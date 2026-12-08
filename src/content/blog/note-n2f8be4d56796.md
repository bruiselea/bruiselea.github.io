---
title: "サービス終了したQrio Q-SL1をHomeKitで再利用する"
description: "中古で入手した初代Qrio Smart Lock（Q-SL1）を、ラズパイとHome Assistantを使ってiPhoneの「ホーム」から操作できるようにしました。玄関にはXIAO ESP32C3をBluetooth中継器として置き、離れた場所の…"
publishedAt: "2026-11-13T20:43:35.000+09:00"
tags: ["スマートホーム", "ラズパイ", "esp32", "HomeKit", "Qrio"]
genres: ["electronics"]
sourceUrl: "https://note.com/nuunnu/n/n2f8be4d56796"
---

<img alt="" class="article-cover" decoding="async" height="670" src="/blog-media/2f2ffc0865268ec465261013.webp" width="1280"/>

<p id="f43744b5-98da-43c0-a02e-e5c18510ab8b">中古で入手した初代Qrio Smart Lock（Q-SL1）を、ラズパイとHome Assistantを使ってiPhoneの「ホーム」から操作できるようにしました。玄関にはXIAO ESP32C3をBluetooth中継器として置き、離れた場所のラズパイと自宅LANで接続しています。</p>

<p id="8dce3805-8cd3-4476-9674-b0db5aebc710">実装にあたっては、旧Androidアプリの通信処理を解析し、所有者登録と操作認証を再実装しました。また、ファームウェアの読み書きを調査する過程で、通常の所有者認証とは別に利用できる保守経路を確認し、その経路を閉じる差分パッチを作成しました。</p>

<p id="a576ded2-8712-41e1-8602-de63b28db197">途中では、最初の対策版への切り替え後に本体が起動しなくなり、UARTで復旧しています。本記事では、最終的な構成だけでなく、起動障害の調査と、その後に変更した設計も説明します。</p>

<p id="57bfff5a-cb23-4714-bad0-9c11b8d9f55f">コードと日本語・英語の資料は<a href="https://github.com/bruiselea/qrio-sec002/releases/tag/v0.9">qrio-sec002 v0.9</a>として公開しています。対象は所有するQ-SL1の1個体で、以下は2026年11月4日公開のv0.9までの作業記録です。解析と実装にはCodexを併用し、本体の配線・電池操作・設置・動作確認は手元で行いました。</p>

<h2 id="c0ec88cb-5776-461b-8e27-e537f08b3a9f">背景と目的</h2>

<p id="0e59dfad-25f3-4eca-b32d-f3428e72a52e">Q-SL1は、ドア内側のサムターンをモーターで回す初代Qrio Smart Lockです。2023年にアプリ公開とサービスが段階的に終了し、新規登録などができなくなりました。その後も残っていたアプリによる施解錠は、2026年7月15日に終了しています。<a href="https://support.qrio.me/hc/ja/articles/54402454400537">2023年の公式告知</a>、<a href="https://support.qrio.me/hc/ja/articles/56042174266905">2026年の公式告知</a></p>

<p id="96397e80-acb0-4c83-a5cb-c44a1004f6b6">今回入手した個体にはオーナー登録カードが付属していましたが、以前の登録履歴は不明でした。本体のモーターやBluetoothを再利用し、Qrioのサーバーへ依存せずに所有者認証と操作を自宅で処理することを目標にしました。</p>

<p id="df06ff04-9348-492a-9e8e-230f4b65bb41">実現したかったのは、次の三点です。</p>

<ul id="0bf40d66-080e-4743-b0b3-92b6d082dbdd"><li><p id="3e7ed4cd-7e1b-466d-bf95-6441fc2b16b6">登録済み所有者鍵を使い、自宅のプログラムから施錠・解錠・状態取得を行う。</p></li><li><p id="39bd7a8b-8b64-4c5e-9af0-bbd4800f17e5">iPhoneのホームへ鍵を追加し、普段の操作画面として使う。</p></li><li><p id="49d42f32-db74-453f-9c26-c150f6dab5b9">ラズパイを玄関へ常設せず、LAN経由で鍵の近くのBluetoothへ接続する。</p></li></ul>

<p id="1c0d7b37-73d4-4bec-bcb5-8b5678e0382e">Q-SL1の分解や端子、独自ファームの先行調査として、bakueikozo氏の<a href="https://github.com/bakueikozo/qriohack">qriohack</a>と<a href="https://honeylab.hatenablog.jp/entry/2023/06/03/090731">honeylabの記事</a>を参考にしました。今回の実装や調査結果と、先行調査の範囲は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/SOURCES.md">出典一覧</a>に分けて記載しています。</p>

<h2 id="90a371e2-d356-4c52-b83a-72799d2d7d17">最終的なシステム構成</h2>

<p id="4ac29fb8-353c-41d5-8a13-0cf8243f9860">Q-SL1本体はBLEで通信します。Wi-Fiや有線LANへ直接接続する機能はないため、鍵の近くにXIAO ESP32C3を置き、Bluetoothの通信を自宅LAN経由で扱う構成にしました。<br/></p>

<figure id="554f8a86-be8d-42c7-a02c-71e1b7adaa54"><img alt="" decoding="async" height="1320" loading="lazy" src="/blog-media/99f1c33cf9e31ee1f89004cd.webp" width="1280"/></figure>

<p id="b2e4fab7-4cdc-40d5-8cd7-8de97cc0fa53">HomeKitの実装とペアリングはHome AssistantのHomeKit Bridgeを使っています。XIAO側のBLEプロキシとLAN通信はESPHomeを利用し、独自に実装したのはQ-SL1の認証・操作処理と、遠隔のGATTへ接続する部分です。</p>

<p id="55d98975-f628-4859-ac5b-833e64069d13">役割と秘密情報の置き場所は、次のように分けました。</p>

<ul id="8709b785-5736-4381-ac33-ec2dae195966"><li><p id="089b529d-f7d8-469f-a47e-1d3a710b5aee"><strong>ラズパイの操作プログラム</strong>　役割は所有者認証、操作要求、結果の反映。保持する主な秘密情報はQ-SL1所有者秘密鍵、中継API鍵。</p></li><li><p id="31b0a20b-7713-4e87-83bc-efdf1d18c5ad"><strong>Home Assistant・MQTT</strong>　役割はホームとの接続、操作・状態の受け渡し。保持する主な秘密情報はペアリング情報、MQTT認証情報。</p></li><li><p id="19abaa3d-246e-4e44-ac9a-8cd1081100da"><strong>XIAO ESP32C3</strong>　役割はLAN経由のBLEプロキシ。保持する主な秘密情報はWi-Fi設定、ESPHome API鍵。</p></li><li><p id="660f6b3b-16e8-4a49-9bed-a60f9fd5c323"><strong>Q-SL1</strong>　役割は所有者認証の検証、モーター制御。保持する主な秘密情報は本体の登録情報。</p></li></ul>

<p id="572f7c46-1e00-4b88-9259-8d9dd7e8a259">所有者のRSA秘密鍵はXIAOへ渡しません。ただし、ESPHome API鍵もBluetoothプロキシへのアクセスに使えるため、Wi-Fi設定と同様に秘密として扱います。実設定を埋め込んだXIAOの生成済みファームも公開していません。</p>

<h3 id="821861cf-71b1-4c8f-91f0-6dcf156919ea">用意したもの</h3>

<ul id="dbb13b2d-30b6-4e14-bda3-512f9ebd9109"><li><p id="60dc7136-f49e-4387-a701-8abe2f704984"><strong>鍵本体</strong>　自分のQ-SL1、正常なCR123A電池</p></li><li><p id="2815606c-5caa-4624-8164-02d7ba560c18"><strong>操作ホスト</strong>　ラズパイなどのLinuxホスト</p></li><li><p id="d780205d-f764-4ff0-bcb0-4b079558f632"><strong>玄関側の中継</strong>　Seeed Studio XIAO ESP32C3、外付け2.4GHzアンテナ、USB電源</p></li><li><p id="6db35bcc-1257-4695-8994-636cf84637a4"><strong>ネットワーク</strong>　XIAOが接続できる自宅の2.4GHz Wi-Fi</p></li><li><p id="919b8cab-d11c-42a2-9a26-2b696b4bc34a"><strong>ホーム連携</strong>　Home Assistant、認証付きMQTT broker、iPhone</p></li><li><p id="0dd2b42e-e2df-4315-bd7d-8c1aebeadcf7"><strong>新しい操作鍵を作る場合</strong>　個体のオーナー登録カード、対応する旧Android APK</p></li><li><p id="04959fe8-2e93-4cc6-98d7-e4a893760122"><strong>有線調査・復旧</strong>　ESP32-C3 SuperMini、USBケーブル、FPC端子への接続手段、配線、PC</p></li></ul>

<p id="7f6c9aeb-0eee-482d-bc2d-da96e5ff305f">XIAO ESP32C3はLAN中継用、C3 SuperMiniは後述するUSB-UART変換用です。今回、この二つは別の基板を使っています。<br/>Amazonのアソシエイトとして、本記事の筆者は適格販売により収入を得ています。<br/><a href="https://link.amazon/B0bmaidUa">Seeed Studio XIAO ESP32C3をAmazonで見る（広告）</a></p>

<h2 id="176e93f7-5932-42b4-857e-65ec06de3a66">旧アプリから所有者認証を再実装する</h2>

<p id="d98667ee-58b2-495f-9d58-d2f3ab0db4ac">最初にBLEスキャンとGATTの情報取得を行い、モデルがQ-SL1、ファームウェアが1.4.01であることを確認しました。そこから先の登録・操作には、独自プロトコルの再現が必要でした。</p>

<p id="28c2328a-9107-4db9-9c2f-241d9340c753">旧Androidアプリ1.8.7のJava処理とネイティブライブラリーを調べ、メッセージの構造、鍵生成、署名、応答確認の順序を追いました。暗号処理にはAES、HMAC、RSA、Sony MQが含まれており、既存ライブラリーを使う部分と独自に再実装する部分を分けています。</p>

<p id="08cf0e6e-0250-4aba-bc7e-d22324486c36">Sony MQの鍵生成はPythonで実装し、元のネイティブ処理をメモリー内でエミュレーションした結果と、九つの合成入力で照合しました。旧APKの挙動を参照した実装であり、クリーンルーム実装とはしていません。</p>

<h3 id="d027d4c4-b8eb-4166-8f7e-1480fc7a4852">登録応答と操作認証を分ける</h3>

<p id="5321c561-794e-4dd8-b7cb-3943832d7f76">初期の実装では、登録の応答が返っても、その後の操作がstatus=132やstatus=130で拒否されました。物理確認や送信順序を調べ直す中で、認証要求に使う値の長さにも誤りが見つかりました。</p>

<ul id="df8ab542-eef7-4f53-b3a5-f8d8699a4868"><li><p id="5956c47d-f966-4b46-b6a0-3e11ab51efbc"><strong>認証要求で使う値の長さ</strong>　修正前は8バイト。修正後は32バイト。</p></li><li><p id="ffdce23b-34bc-4448-bf92-b7020796c00d"><strong>要求全体の長さ</strong>　修正前は266バイト。修正後は290バイト。</p></li></ul>

<p id="46e1c390-d45a-41d2-9579-a7a8639f864d">修正後、認証付きReadStatusが成功しました。拒否コードだけで登録状態を推測するより、送信したバイト列と純正アプリの処理を照合することが重要だった事例です。</p>

<p id="ecb70289-bd14-4117-a3b7-df8f5f48ebfd">公開版では、この経験を踏まえて、登録ACKを受けただけでは操作可能と判定しないようにしました。新しい接続で認証付きReadStatusが成功した場合だけ、検証済み状態として操作鍵を出力します。</p>

<h3 id="a8a34cda-3803-433b-9d3b-1b5424378ead">秘密鍵を先に保存する</h3>

<p id="ce03c2db-4d47-4d27-a8b5-3f163c05866d">鍵を生成して本体へ登録する処理では、応答喪失や接続断が起きても、同じ秘密鍵を使って再開できる必要があります。そこで、公開鍵を本体へ送る前に、全鍵を暗号化vaultへ保存する順序にしました。</p>

<p id="35a39668-871c-4a03-a3df-8f7a2bbe2203">vaultはscryptとAES-256-GCMで保護し、パスフレーズは端末で非表示入力します。このパスフレーズは今回自分で設定する保存用のもので、以前の持ち主のパスワードや登録カードのコードではありません。</p>

<p id="f8ae4552-8361-4189-bfc3-e733f7b6456e">認証確認後に出力するowner.jsonには、操作に必要な情報だけを含めます。一方、出力ファイル自体は施解錠できる平文の秘密情報なので、非公開の保存先とアクセス権の管理が必要です。</p>

<h3 id="00b2c29e-831e-441f-b749-d230bb7677e9">新規登録には対応する旧APKが必要</h3>

<p id="5ba3c386-1778-42db-8e31-d786ca210f29">新しいMQ公開鍵を生成するには、対応する旧APK内のlib/x86_64/libmq.soから係数表を読む必要があります。公開版は利用者が指定したファイルをデータとして読み、対応ファイルのSHA-256を照合します。APKのインストール・実行・自動取得は行いません。</p>

<p id="40d54730-4776-47e0-b2b0-59e19c8583a5">APK、ネイティブライブラリー、係数表は配布していないため、<strong>登録カードだけで新規登録を完結できる配布物ではありません</strong>。既存vaultの認証確認・操作鍵の出力・日常の施解錠にはAPKは不要です。</p>

<p id="a524dbaf-519a-40fa-84cd-9dafbfdf59de">詳細は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/onboarding/README.ja.md">所有者登録とvaultの手順</a>にまとめています。公開版の新規登録コマンドは合成試験までで、実機の通し試験は未実施です。</p>

<h2 id="e9bfe567-c7ad-49c0-aa39-d4fa0e7c5ae2">BLE経由のファームウェア読み出しと試験</h2>

<p id="98e0a7fe-aea8-4e73-a812-0fb164e53c79">通常のGATT操作とは別に、SDKの情報からL2CAPの保守・更新用経路を調べました。Windows標準のBLE APIから直接扱えない通信があったため、この調査にはラズパイを使いました。</p>

<p id="a28f80aa-aa04-4e47-88e1-1d5ea8f7d20b">所有する個体では、この経路からメモリーの読み出し・書き込みができることを確認しました。通常の所有者認証とは別に利用できたため、利便性だけでなく、本体の対策対象としても扱うことになりました。</p>

<p id="0fb3468b-8146-4d6d-837b-2bf62408b41d">取得したのは、外部EEPROMの64KiB、65,536バイトです。チップの全ROM・全RAMのバックアップではありません。応答の長さやチェックサムを検査しながら取得し、個体情報を含むため、保存データは暗号化して管理しました。</p>

<h3 id="0afdcecf-200c-4a6e-b217-aa657d9c5d2f">最小変更版で書き込みと起動を確認</h3>

<p id="aeef7e26-7603-45dd-8990-90476f0e339a">最初の変更は、版表示1.4.01をDEV001へ変えるだけにしました。六文字のうち変更するのは四バイトで、起動処理やRAM配置には手を入れていません。</p>

<p id="454c975b-657c-43bf-86cb-a68b31475fa1">純正を残して予備側へ候補を配置し、読み戻してから起動先を切り替えました。再接続後にDEV001が返ること、純正へ戻すと1.4.01になることを確認しています。</p>

<p id="1e0e9434-acd9-4eb7-a994-d254db0eb06a">この試験で確認できたのは、最小変更版の転送、起動先の切り替え、通常起動と復帰です。起動処理を変える候補の安全性まで、この結果から判断することはできませんでした。</p>

<h2 id="f39f76cb-5184-4484-8e0e-ebff1091a06c">最初の対策版で発生した起動障害</h2>

<p id="bf991eba-2508-4a10-b89a-a92913f1f000">保守経路を閉じる最初の候補をSEC001としました。SEC001では初期化処理をフックし、通信テーブルを変更するためのコードを追加しました。追加コードは120バイトで、DSレコードとRAMの動的領域の境界も変更しています。</p>

<p id="d7034ab2-17cd-4038-a9d4-bf5be4ba25df">候補の転送と読み戻しは一致していました。純正を選ぶ状態では再起動と所有者認証も通りました。しかし、SEC001を起動先に切り替えると、起動音とBLE広告が出なくなりました。電池の再投入後も、PCとラズパイの両方で検出できませんでした。</p>

<h3 id="126bc039-dc90-474c-aad4-8b42b4d61e1e">純正が残っていても無線復旧できなかった理由</h3>

<p id="c2edd549-4068-400d-aef4-e1e097edeadd">純正イメージはEEPROMに保持していましたが、起動に失敗したら自動的に純正へ戻す監視・ロールバックは実装していませんでした。</p>

<p id="fa98ba17-1fdf-4bfd-9c3f-7e029435cda4">想定していた無線復旧は、新しいファームがBluetoothを開始し、要求を受け取れることに依存していました。広告開始前に停止すると、復旧要求を送るための接続自体が成立しません。</p>

<p id="150cc9de-2e0f-4799-9e1c-89e9232359f9">この設計では、「純正を保存していること」と「故障後に純正を再選択できること」が別でした。実機への切り替え前に、失敗したアプリに依存しない復旧経路を用意しておく必要がありました。</p>

<h3 id="0ed0c41a-66ab-4cd6-b92a-eccdcf10d43b">RAM境界で見つかった32バイト差</h3>

<p id="18c475eb-da4c-476e-8433-4de394cae63e">故障後の調査で、SEC001の動的メモリー開始位置に、SDKの計算規約との差が見つかりました。比較した規約は、常駐領域末尾へ32を加え、16バイト境界へ整列するものです。</p>

<ul id="fd8705c2-b3b1-4413-b039-4ff1433f07d7"><li><p id="93866e2f-df54-468d-9269-05a5e2d1116f"><strong>常駐領域または追加コードの末尾</strong>　純正は0x20A11C。SEC001は0x20A200。</p></li><li><p id="fc2c1654-9844-4604-a384-28bc96a196d1"><strong>実際の動的領域開始</strong>　純正は0x20A130。SEC001は0x20A200。</p></li><li><p id="48635646-c41b-4d0a-a99b-7abe64cd48ed"><strong>同じ規約で計算した開始位置</strong>　純正は0x20A130。SEC001は0x20A220。</p></li><li><p id="2e20bc5f-eb75-43b4-a797-8f771ba40fa2"><strong>規約との差</strong>　純正は0。SEC001は32バイト。</p></li></ul>

<p id="d1dffb04-578e-4865-8c4b-2f115677a815">この差は確認しましたが、停止した瞬間の命令アドレスやレジスターは取得していません。実際にアロケーターが追加コードを破壊した記録もなく、<strong>32バイト差が今回の直接原因だったとは断定できません</strong>。</p>

<p id="1d1f2cb2-797a-49a8-a119-57439fb8738c">通信テーブルの範囲・整列・件数の検査不足も見つかりました。異常なポインターを与えると落ちる条件付きの反例は作れましたが、それが実機で起きたことの証明ではありません。</p>

<p id="8cb18e1a-dce0-4790-94ed-5a3d7c5138fe">比較に使ったSDKの固定参照先と、観測・推定の区別は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/docs/BOOT_FAILURE.ja.md">起動障害の技術報告</a>に記載しています。</p>

<h3 id="dc8689ae-938e-4a7f-852b-7f1244364f43">オフライン試験で再現していなかったもの</h3>

<p id="5d682de7-233b-40bd-a258-3bce0f65d1a0">投入前の試験では、本来の初期化関数の一部をスタブに置き換え、通信テーブルも初期化済みの人工データを使っていました。実際の確保・登録順、割り込み、周辺回路、省電力復帰を十分に再現していませんでした。</p>

<p id="053f10cd-8d27-419d-8457-0098d11566e0">また、RAM境界を候補側の定数と比較していたため、独立した配置規約との違いを見逃していました。読み戻し一致、候補コードの妥当性、実機起動、故障後の復旧を、それぞれ別の確認として扱う必要がありました。</p>

<h2 id="8800f4a4-42e2-4701-9581-af2aaaac5fc2">C3 SuperMiniを使ったUART復旧</h2>

<p id="9a947f6c-f388-44cf-b626-0e327659013b">無線で接続できなくなったため、ESP32-C3 SuperMiniをUSB-UART中継器として使い、ROMのプログラミング経路から調査しました。</p>

<p id="76a09f5b-a7a8-4185-a0ab-c7c05d36b32e">まずQ-SL1を接続しない状態でGPIO4とGPIO5をつないでループバック試験を行い、中継の往復を確認しました。その後、試験用配線を外してQ-SL1へ接続しています。</p>

<p id="8f732483-4963-45d9-ae29-1a683546265d">配線は次の三本です。F番号はQ-SL1側フラットケーブルの端子番号で、C3のGPIO番号とは別です。</p>

<ul id="1b99c013-e1b9-4895-bed7-34ea4102d6ea"><li><p id="b35a741a-07bd-4340-af03-a565b5100518"><strong>F9：Programming RX</strong>　C3 SuperMini側はGPIO5：TX。信号方向はC3 → Q-SL1。</p></li><li><p id="cf795c42-3e5f-4018-8b1e-3c3bb7b26ac2"><strong>F10：Programming TX</strong>　C3 SuperMini側はGPIO4：RX。信号方向はQ-SL1 → C3。</p></li><li><p id="601f1969-7f43-4c8b-8b7c-af63ed6c561b"><strong>F11：GND</strong>　C3 SuperMini側はGND。信号方向は共通GND。</p></li></ul>

<p id="a361de41-0255-4b12-bf4f-45e91a458bd1">本体の電池とC3のUSBを外してから配線します。Q-SL1は電池で給電し、C3の5V・3V3/VCCやF1・F2・F3は接続しません。UARTは3.3Vロジック、115200bps、8N1、フロー制御なしです。端子の表裏や番号の対応は現物で確認する必要があります。</p>

<p id="cc1b81f9-0953-426c-bdc1-cd6cf4196a7f">対象個体では、C3のUSBを先に接続し、その後でQ-SL1へ電池を入れる順序でROM側と通信できました。通常起動の判定はこの配線状態で行わず、電池とUSBを外して三本の配線を取り外し、電池だけで起動して確認しました。</p>

<h3 id="89884c0d-348d-49ad-a155-e8c2decc5ef1">ACKと実際の変更を区別する</h3>

<p id="30312cea-33ba-44b8-964e-74a47c9e58c8">ROM側では標準HCIに応答があり、EEPROM全領域を独立に二回取得できました。二回のデータは全バイト一致し、正常時バックアップとの比較で、次を確認しました。</p>

<ul id="9143de15-ee9e-4953-9205-cd918aa37dd1"><li><p id="e33e569c-ff84-4bd9-bd05-30622c133a12">純正DS1は正常時と一致していた。</p></li><li><p id="8d64b55f-f906-4be4-bed3-b5b213687ae3">SS1の先頭以外の39バイトも正常時と一致していた。</p></li><li><p id="a474b96c-240a-4b09-a0bd-875ca467fbe2">DS2のSEC001は転送時に保存した候補と一致していた。</p></li></ul>

<p id="94b812fa-8ec6-4a4d-bafe-fc71f6113c23">少なくとも保存されていた内容では、候補の転送不一致は見つかりませんでした。</p>

<p id="290b34b0-605b-48a2-867e-bbf22506b8ff">最初の起動マーカー復元試行では書き込みACKが返りましたが、読み戻すとEEPROMは変化していませんでした。その後、既存ROMの書き込み保護コールバックなどの設定を整えることで、実際の書き込みと読み戻しが一致しました。</p>

<p id="29f42df7-14f5-45a5-9bdf-dddf02052b98">実機の起動復帰を確認したのは、起動実績のあったDEV001を予備領域へ配置・選択した後です。配線を外した電池起動で、音・ランプ・広告・版表示と、既存所有者鍵によるReadStatusを確認しました。</p>

<p id="4971c613-e69a-4dd0-b809-f71ff677901a"><strong>マーカー1バイトの復元だけで、純正の通常起動まで実証した記録ではありません。</strong> 後から公開した限定復旧コマンドも、今回の実機復旧手順と同一ではありません。</p>

<h3 id="1f20dd84-a634-42da-9578-89568a3e8827">公開版の有線ツールは限定復旧に絞る</h3>

<p id="19fa463e-6adb-4b95-b67a-2848786f93b7">公開した有線ツールでは、正常時バックアップ、故障時データ、直前の独立二回読み出しを照合します。純正DS1とSS1の条件が一致する場合だけ、起動マーカーを戻す処理を行います。</p>

<p id="ef7c13e2-1175-431d-b994-53845325611e">永続変更はその1バイトに限定し、残り65,535バイトが不変であることを全体読み戻しで検査します。応答喪失時には書き込みを自動再送しません。RAMの一時設定の復元と、配線を外した通常起動も別に確認します。</p>

<p id="6bb4629c-1ab4-40cc-940b-0f9d972d7130">全消去や全EEPROMの書き戻し、壊れた純正イメージの再生成は行いません。条件と機材、操作手順は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/wired/README.ja.md">有線キットのREADME</a>にあります。公開CLIの実機通し試験は未実施です。</p>

<h2 id="ff3960ae-8da9-4a7f-8006-819dfd3ddfd9">SEC002で変更した設計</h2>

<p id="ccb50116-7c11-4ebc-aa32-8cb615b2cb86">復旧後、起動配置を変えずに対策を収める方針でSEC002を作成しました。</p>

<ul id="2bef7b9b-358a-4664-882d-fb2e8bb905bd"><li><p id="d4fff090-c8ff-41e0-869c-2f6e8e4f84e8"><strong>対策コードの配置</strong>　SEC001は末尾へ実行コードを追加。SEC002は使用しなくなる既存OTA処理領域を再利用。</p></li><li><p id="28e0ac2c-74cf-44a1-9e13-bcac733e64c0"><strong>追加RAM・追加DSレコード</strong>　SEC001は変更あり。SEC002は追加なし。</p></li><li><p id="7b3ce47f-4d5b-44cf-a52b-49fd1fb48594"><strong>動的メモリー境界</strong>　SEC001は変更。SEC002は純正のまま保持。</p></li><li><p id="c5cfbda8-5798-4aeb-8fde-ad9bbe8a51e8"><strong>通信テーブル検査</strong>　SEC001は不十分。SEC002は範囲・整列・件数などを検査。</p></li></ul>

<p id="fecc44b6-f964-4717-a8f6-2868fa307145">SEC002は、プロファイル初期化後に既存テーブルの保守用経路を無効にし、旧OTA更新も拒否します。通常の所有者認証・施解錠・状態取得は残します。対策の適用成功を確認できた場合だけ、広告開始へ進む構成です。</p>

<p id="b131b865-fca1-4209-82e8-40c8c0f14c91">今回のSEC002は有線で導入しました。配線を外した通常起動、既知の保守経路の拒否、所有者認証、電池再投入後の対策維持を同じ個体で確認しています。</p>

<p id="c9a70b26-5b52-4435-9ac6-85e7d8973b82">この対策は自動復旧機能ではありません。無線FWUと旧OTAを閉じるため、<strong>SEC002導入後のQ-SL1本体ファームの保守はUARTで行います</strong>。XIAOのWi-Fi経由の更新とは別です。既知の経路を限定的に閉じるもので、BLE全体や暗号系、物理・機械部分の安全性を網羅した監査とはしていません。</p>

<p id="b9713d0b-0e09-4392-be30-cd0de1d2a4ea">詳細は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/SECURITY.md">セキュリティの範囲</a>に記載しました。</p>

<h2 id="9023a5f1-ec98-4970-b4e3-7b67459b0371">XIAOを使ったLAN中継の実装</h2>

<p id="0a78d645-face-4527-9646-c5fa0c1fa690">最初はラズパイの内蔵Bluetoothで直接操作していました。しかし、本体をドアへ設置すると広告が見えなくなり、ホーム側が操作中のままになることがありました。ラズパイを玄関へ近づけると施錠できたため、まず近距離の通信を成立させ、その後で中継を追加しました。</p>

<p id="18d097d8-0e41-44a1-89a0-473105b6454f">XIAOは玄関近くでUSB給電し、Q-SL1との配線は行いません。ラズパイ側の所有者認証処理を保ったまま、GATTの読み書き・通知をESPHome API経由へ置き換えました。</p>

<p id="b6609e9b-0efa-437c-a645-78351bc90b74">実装上は、次の点で修正が必要でした。</p>

<ul id="ea34e8d9-dde3-43fc-a500-252fbbc5f951"><li><p id="bba899a2-b16f-4c97-b956-00f6638dda09"><strong>整形済み広告を待っても受信できない</strong>　利用版のESPHomeが返すRAW広告を境界検査付きで解析</p></li><li><p id="2402e2ea-9660-4ce6-a219-be982480a1f9"><strong>スキャン終了後にGATT応答を受け取れない</strong>　広告の購読をBLE切断まで維持</p></li><li><p id="0fdbe746-1756-445c-98dd-1d9b060eaa28"><strong>接続中のボンド解除でリンクが切れる</strong>　ボンド解除をBLE接続前に実施</p></li></ul>

<p id="e50924c6-e565-435f-8d9c-afb43277ca01">使用したのはESPHome 2026.10.2とESP-IDF 5.5.6です。特に、広告の購読先API接続がGATT応答も受け持つため、対象を見つけた時点で購読を終了してはいけませんでした。</p>

<p id="9799dbe0-9501-4c1b-8dd0-ac0dd687a308">切り替えは、LAN中継経由で認証付きReadStatusが成功してから行いました。その後、ラズパイを元の位置へ戻してiPhoneから施錠し、実際の回転と、正常モーター完了・LOCKEDの記録を確認しています。</p>

<p id="56603b57-3839-48c6-9402-86817c40ec1f">Wi-FiとBLEはXIAOのアンテナを共用します。今回の配置では動作しましたが、特定の到達距離や遅延を保証するものではありません。設定は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/relay/README.ja.md">中継の手順</a>、接続管理の注意点は<a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/relay/TESTING.ja.md">中継の検証資料</a>にまとめました。</p>

<h2 id="002928b9-1b17-44c0-92c3-6545d2388581">応答速度と状態管理</h2>

<p id="62d645dd-16b5-40e5-9384-1a001f25b1b5">当初はホームで操作してから本体が動き始めるまで、十〜十五秒ほどかかることがありました。常時接続では電池消費が増えるため、操作の都度接続する方針を維持し、不要な待機を減らしました。修正後は以前より速くなったと感じましたが、一定の応答時間を保証するものではありません。</p>

<p id="789c6143-6ec1-4783-a9ea-5f6824807ed9">状態の扱いでは、実際に確認できた範囲だけを反映するようにしています。</p>

<ul id="e278928c-819a-4d86-9a01-d3019b9ac172"><li><p id="1eb8f268-58fd-4e40-a592-46b82821b10f"><strong>モーターが正常完了</strong>　完了結果を状態へ反映</p></li><li><p id="e5943539-7ec2-45cf-9322-894d974db9e9"><strong>最後の正常完了から30秒経過</strong>　状態不明へ戻す</p></li><li><p id="b7b5e063-3bc7-431a-a72f-784dd086964d"><strong>通信断で操作結果が不明</strong>　モーター命令を自動再送しない</p></li><li><p id="54cb503c-5852-4651-a2cc-f1cb07f12643"><strong>手動でサムターンを操作</strong>　継続的な位置追跡は未対応</p></li></ul>

<p id="898d6b11-17d4-4e1a-8504-a565d464b52b">通信断後の自動再送をしないのは、要求だけ届いて応答が失われた場合に、同じモーター操作を再実行しないためです。また、手動操作を追跡していない以上、古い施錠状態を現在の状態として表示し続けない方針にしました。</p>

<h2 id="0231faa7-88a2-4834-86dc-81bb557c857b">公開コードと検証範囲</h2>

<p id="ac0af0aa-e2f2-4b5f-9169-e3abd66a2b41">v0.9には、次のソースと資料を含めました。</p>

<ul id="b56b9ef8-79f3-4121-9741-be8a51bc4e34"><li><p id="c235e72a-cf82-45bb-84df-48af5ed1bce2"><strong>onboarding/</strong>　所有者登録、暗号化vault、認証確認、操作鍵の出力</p></li><li><p id="e55555e2-6b08-498c-9a8f-7431f94100ba"><strong>relay/</strong>　操作ランタイム、XIAO設定、LAN中継、常駐・ホーム連携手順</p></li><li><p id="f88b8bf6-9eee-4456-ba4d-8b5372f76773"><strong>qsl1sec/・patches/</strong>　SEC002差分と生成・初回導入ツール</p></li><li><p id="ba2a3d85-fe42-47d8-ba74-2b598bb40235"><strong>wired/</strong>　C3のUART中継、暗号化バックアップ、限定復旧</p></li><li><p id="6f900ce5-eac2-4a0b-97b3-ecb418c52a97"><strong>docs/</strong>　起動障害、導入・復旧条件、検証資料</p></li></ul>

<p id="5f44f9cb-841c-44e6-b17e-d85f45fd98d3">実際の配布ZIPを展開したWindows環境で、次の合成試験を行いました。</p>

<ul id="9c8de517-d13b-4f28-975f-6fc8773f843d"><li><p id="99b764c5-c70f-47c6-9067-48bc2fe57d49"><strong>ファームウェアツール</strong>　11</p></li><li><p id="4d5b6cf3-96bf-4ff4-8315-d654379869ee"><strong>中継ランタイム</strong>　13</p></li><li><p id="727bf249-e145-4851-83de-8aa071f9bf5f"><strong>所有者登録・vault</strong>　29</p></li><li><p id="663e0669-3daa-4117-bebc-b9b59962323f"><strong>有線キット</strong>　27</p></li><li><p id="1f255c4f-f865-4701-b032-b2fad74c768d"><strong>合計</strong>　80</p></li></ul>

<p id="70ec52ad-d456-470c-ab5e-3fb0b7ae336e">合成データや模擬通信相手を使う試験であり、80回の実機操作や起動試験を意味しません。公開後に配布物を再ダウンロードし、ZIPの一致も確認しています。</p>

<p id="6edcd2af-ec6a-473b-8c05-f53d01e58e0a">実機の確認範囲は、次のように分けています。</p>

<ul id="8846b325-1d5e-4b76-97b5-820a1a715e1f"><li><p id="c4f4e31d-1aa9-4d99-98ce-df6dc04349b2"><strong>所有する1個体のSEC002</strong>　有線導入、通常起動、既知経路の拒否、所有者認証を確認</p></li><li><p id="a7b08700-5528-4027-b9d3-b319b49354e5"><strong>XIAO経由のHomeKit施錠</strong>　玄関設置後、ラズパイを離した配置で確認</p></li><li><p id="bcd91cf6-322a-46ed-bad1-f28e4b5d993c"><strong>公開版の新規所有者登録</strong>　実機通し試験未実施</p></li><li><p id="1e7e2468-6fd6-4f67-a314-0c9bac698904"><strong>公開版の純正→SEC002全無線導入</strong>　実機通し試験未実施</p></li><li><p id="2eea854f-9041-4f03-bd56-84cfe6735c5b"><strong>公開版の限定復旧CLI</strong>　実機通し試験未実施</p></li><li><p id="71714409-3eed-4082-b2b8-e62204022c5f"><strong>別個体・長期運転・新環境の一括構築</strong>　未確認・未実施</p></li></ul>

<p id="01b61c0c-7af9-4fa2-8134-99a2460d8738">Apple Walletのホームキー、NFC解錠、iPhoneからの直接BLE操作、XIAO単体の所有者認証は実装していません。外出先からホームで操作する場合は、ホームハブなど別途の構成が必要です。</p>

<p id="ee724f70-e8af-478a-92d2-0f9a0fe11341">独自コードはMIT Licenseで公開していますが、純正ファーム、APK、SDK、係数表、個体のバックアップや鍵は同梱していません。第三者のソフトやデータの権利は、それぞれ別に扱います。</p>

<h2 id="e1b033e3-30f9-487f-9b21-247a58e11024">今回の開発で得たこと</h2>

<p id="2aa537bc-5446-40b5-99d3-c42666cad9a4">Q-SL1のように公式の入口がなくなった機器でも、手元の本体と過去のアプリを調べることで、ローカルで操作する経路を再構築できました。ホームとの接続やBLEの遠隔化には、Home AssistantとESPHomeの既存基盤を利用できました。</p>

<p id="5702e4f6-8f99-49db-bc92-cfee6a3ceb43">一方、起動障害では、バックアップと復旧経路を別々に設計する必要があることを確認しました。候補の読み戻しが一致し、純正が保存されていても、変更後のアプリが止まると復旧できない構成では十分ではありません。</p>

<p id="c77af8be-c77f-441d-9b83-51ed5eda7cc6">今回の実装では、その後の対策を起動配置を保つ差分に絞り、有線の独立した経路と、段階ごとの検証を整理しました。直接の停止原因には未解明の部分が残りますが、その制限を含めて資料にしています。</p>

<p id="0c88262f-2838-4c4e-8920-7dc40a343aca">現在は、玄関のXIAOを経由し、iPhoneのホームからQ-SL1を施錠できる構成で運用しています。導入条件や未検証範囲を確認したい場合は、<a href="https://github.com/bruiselea/qrio-sec002/tree/v0.9#readme">v0.9のREADME</a>を参照してください。</p>

<h2 id="6d8e2f69-a0a0-4340-9fd6-e3d902791d91">参考資料</h2>

<ul id="d54156e9-800d-498b-8e1f-ddf712a76bcf"><li><p id="a7aaccee-ea34-4eab-805d-280c9f37de77"><a href="https://github.com/bruiselea/qrio-sec002/releases/tag/v0.9">qrio-sec002 v0.9 Release</a></p></li><li><p id="ee8bcf6e-2131-4ef3-827a-0c0403addd04"><a href="https://github.com/bruiselea/qrio-sec002/blob/v0.9/SOURCES.md">プロジェクトの出典一覧と謝辞</a></p></li><li><p id="0799a892-3001-43dd-8422-aebf147a3155"><a href="https://github.com/bakueikozo/qriohack">bakueikozo / qriohack</a></p></li><li><p id="b89885d2-0e6e-4666-aa61-3ed676727f1c"><a href="https://honeylab.hatenablog.jp/entry/2023/06/03/090731">honeylabの先行調査</a></p></li><li><p id="bf623d19-91e2-4b26-bebf-0bce043a79a5"><a href="https://esphome.io/components/bluetooth_proxy/">ESPHome Bluetooth Proxy</a></p></li><li><p id="7bf3b6d9-ef43-403d-a633-1de1acb1a89c"><a href="https://www.home-assistant.io/integrations/homekit/">Home Assistant HomeKit Bridge</a></p></li></ul>

<p id="4740332d-a333-4cc6-a545-3c7f03719fa1">端子や独自ファームの先行調査、メーカー・SDK資料の固定参照先、旧APK解析の来歴、依存ライブラリーごとの利用範囲は、出典一覧へまとめています。</p>

<p id="75ac1527-46bf-4da1-9ed9-a7d18e85c0ef">同じQ-SL1で試した方は、使った構成や動作結果をコメントで教えてください。<br/>本記事は、開発ログをもとにAI（Codex）が作成しました。</p>
