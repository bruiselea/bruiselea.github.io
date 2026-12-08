---
title: "Mac を放置するとスタックチャンの顔が出てくるスクリーンセーバを作った"
description: "リポジトリ: 「画面を開いたまま放置すると、スタックちゃんの顔になる」——それだけのアイデアから始めた。"
publishedAt: "2026-06-06T01:57:09.000+09:00"
tags: ["アプリ開発", "MacBook", "Github", "swift", "stackchan"]
genres: ["app-development"]
sourceUrl: "https://note.com/nuunnu/n/nff4aff8c3cd3"
---

<img alt="" class="article-cover" decoding="async" height="671" src="/blog-media/95b0673c0e63b99901e10189.webp" width="1280"/>

<p id="dd46cb19-7649-469a-bc77-91a00a26ebc4">リポジトリ:</p>

<figure id="19565e32-0963-42ff-bd04-b217f43c377c"><figcaption><a href="https://github.com/bruiselea/stackchan-screensaver">github.com/bruiselea/stackchan-screensaver</a></figcaption></figure>

<h2 id="87345219-87c7-453e-a695-c2c83a03b51d">きっかけ</h2>

<p id="557de4f4-e383-46e6-87db-f8ed8349e0d3">「画面を開いたまま放置すると、スタックちゃんの顔になる」——それだけのアイデアから始めた。</p>

<p id="7a34fd4b-08ef-4439-9226-146880d1cfbc">スタックちゃん (Stack-chan) は、瞬きしたり呼吸でゆらいだりする小さな卓上ロボット。あの顔がスリープ前の Mac にふっと出てきたら可愛いだろう、というだけの動機だった。スクリーンセーバを作ったことは一度もなかったので、ほぼ手探りでのスタートになった。</p>

<p id="9c975dc9-d73c-4811-8bdd-c96a6e061678">実際に動いている様子がこちら：</p>

<figure id="28d7c5e7-8f8a-41cc-838e-438a1a10afdc"><figcaption><a href="https://x.com/_I__l__l__l__I_/status/2062864911148146901">Xで投稿を見る</a></figcaption></figure>

<p id="e77f182b-771b-41a6-8e80-875e008338cd"><br/></p>

<h2 id="9784d7d2-54d3-4060-a843-b67e5b1a44a1">最初の方針：Electron で両対応</h2>

<p id="2b54de62-8188-45d0-a1c1-a9a097532fc8">最初は Mac / Windows 両方で動かしたかったので、Electron の常駐アプリ方式で雛形を組んだ。powerMonitor.getSystemIdleTime() で無操作時間を監視し、一定時間で全画面ウィンドウを出し、何か入力があれば消す——という素朴な作り。</p>

<p id="5684f1e8-70b9-4ff7-878c-358c135c167e">顔は本家 meganetaaan/m5stack-avatar (MIT) を参考にした。ただし本家はマイコン向けの C++ なので Web にそのままは載らない。そこで Canvas でプロシージャルに描き直すことにした（目・口を図形で描いて、瞬き・呼吸・視線のゆらぎを計算で動かす）。MIT なので、attribution さえ残せば「本家を参考に Web へ移植」という形で公開できる。</p>

<p id="5b910751-396d-441d-a44b-c9fdfa0a643a">これで一度は動いた。瞬きも呼吸もする。けれど——</p>

<h2 id="045121c1-63a2-4b4b-ab62-1ed595ad2414">「これはスタックちゃんじゃないな」</h2>

<p id="03e5b06d-851e-4b2b-96e3-e4931977d7ff">出てきた顔を見て最初に思ったのがこれだった。パーツは同じでも、目のサイズ・位置・間隔が微妙に違う。"それっぽい近似" では本家には見えない。</p>

<p id="dcdffa7f-84c2-4e99-86fb-dcfba67911fa">そこで近似をやめ、本家のソースを読んで既定値をそのまま移植することにした。Face.cpp / Eye.cpp / Mouth.cpp / ColorPalette.cpp を読み、</p>

<p id="eeda61e9-59f0-4023-8723-5e402f1ada3c">・目 = 半径8の塗り円。右目 (90, 93) / 左目 (230, 96)、まばたきは一瞬だけ横線になる本家方式<br/>・口 = Mouth(50, 90, 4, 60) の塗り矩形。待機時は幅90×高4の細いバー<br/>・配色 = 背景黒 / 顔白（本家 ColorPalette の既定）<br/>・仮想画面 320×240（M5 の画面サイズ）に本家座標で描き、ウィンドウ全体へ拡大</p>

<p id="aa0907d6-1898-4b4d-93a0-7cadaf678ebe">という具合に、座標も配色も本家の数値をそのまま使った。これでようやく「スタックちゃんの顔」になった。</p>

<h2 id="8e88f35b-8673-4c63-89a1-56689e1d4216">Electron をやめて .saver にする</h2>

<p id="910750c1-17a6-4930-987a-a5dda1f681c6">動くものができてくると欲が出る。.app 化して、ゆくゆくは配布もしたい。ここで調べていくうちに、Electron 常駐方式の弱さが見えてきた。常駐・オーバーレイ・入力監視はいずれも macOS のサンドボックスと相性が悪く、配布や App Store を考えると面倒が多い。</p>

<p id="367e23c9-0d90-4490-b504-e77001806502">対して、Apple 公式の ScreenSaverView（.saver バンドル）は、</p>

<p id="4ddf1a10-9550-48b0-be25-e253221fb606">・アイドル判定・全画面化・復帰を OS がやってくれる<br/>・常駐やオーバーレイの権限がいらない<br/>・App Store 提出も視野に入る王道ルート</p>

<p id="17abc836-7125-425c-bd7d-762400ef39ac">と、いいことづくめだった。そこで同じ顔を Swift の ScreenSaverView に移植することにした。Canvas 版で固めた座標とロジックがあるので、移植自体はスムーズだった。</p>

<h2 id="25fd16a2-1a35-4ed0-8c0e-00cf0364eb2e">没にしたアイデア</h2>

<p id="1e0261c5-4943-462c-af9b-801bce1fbe59">途中、いくつか欲張ったアイデアも出た。</p>

<p id="274b5c19-ae6c-42d6-8b35-174572eb5bdd">・Mac のジャイロで顔が動く：MacBook の加速度センサ（落下検知用の SMS）を覗けないか<br/>・叩くと音が鳴る<br/>・環境光センサ（ALS）で明るさに反応：ioreg を漁ってみたが、.saver のサンドボックスからは取れず断念</p>

<p id="dea2f14a-5f14-4495-8e9e-2eeb01d4ebab">このあたりは「.saver の中から、許可ダイアログを出さずに取れる情報」という制約に阻まれて没になった。逆に言うと、この制約が次の機能の設計を決めた。</p>

<h2 id="3a71cfaa-c1a0-4a35-9a16-9c34f49e0df0">状態に応じて表情が変わる</h2>

<p id="c09ce347-1113-429f-a306-8132ecc812d1">「重いときは怒り顔」みたいに、状況によって顔が変わると楽しい。しかもこれなら、許可ダイアログの出ない API だけで実装できる。</p>

<p id="d9768ddd-e860-46c1-90a6-d9deb9fc9689">最終的にこうなった（上が優先）：</p>

<p id="642f1931-e1c3-4b0f-b97d-15c61b7709f5">・CPU 負荷が高い / 発熱 → 怒り（目の上を斜め三角でカット）。getloadavg / ProcessInfo.thermalState で取得<br/>・充電中（電源接続）→ 嬉しい（◠ の目）。IOKit 電源情報<br/>・バッテリー &lt; 20% → 悲しい。IOKit 電源情報<br/>・表示が長い（既定 5 分超）→ 眠い（半目）。表示経過時間<br/>・それ以外 → 通常</p>

<p id="1b79d39e-317a-4329-ae7c-83f117532deb">マイク・カメラ・位置情報のようなプライバシー許可が必要な API は一切使っていないので、スクリーンセーバのまま反応できる。放置していると、Mac の機嫌がそのまま顔に出る。</p>

<h2 id="05ffebb8-22cc-4716-8a5a-877623cd908f">ビルドは Xcode なし、CLI だけ</h2>

<p id="0807636e-e937-447c-89a6-816b566caa7c">地味に気に入っているのがここ。Xcode を開かず swiftc だけで .saver を組み立てている。</p>

<p id="02f9b371-8ab5-4fe9-8fb4-2e2bd6a2d866"><a href="http://build.sh">build.sh</a> が、</p>

<ol id="e7881247-22c1-4155-9270-8566b362002d"><li><p id="335a56dd-e0e4-4a79-905f-881da06fa096">arm64 + x86_64 で個別にコンパイル</p></li><li><p id="1f6be3b4-598c-4f1d-9ed6-cee944a1eeae">lipo でユニバーサルバイナリ化</p></li><li><p id="676cabbc-8d7a-4387-9abb-e2faee916592">.saver バンドルとして組み立て</p></li><li><p id="7eb4627a-ba6f-4ba9-9d2a-3ddc5f2ade06">ad-hoc 署名</p></li></ol>

<p id="eb548066-578d-480a-89ea-1eed93958290">までを自動でやってくれる。</p>

<p id="68387878-dcce-4c7e-9c58-28a0b1e0bf5a">（以下は note の「コード」ブロックに入れると読みやすいです）</p>

<p id="b27a16c6-afb9-46e7-a09b-ba7143472d70">cd macos-saver<br/>./build.sh open      # ビルド → ~/Library/Screen Savers へ導入 → 設定画面を開く</p>

<p id="cf6c1714-4960-4338-9d8a-e5996f274c88">表情の確認も、アイドルを待たずにプレビューできるようにした：</p>

<p id="9ac48715-3ff6-4623-b3c3-69b02bfd55f8">./build.sh preview   # n:通常 / h:嬉しい / a:怒り / d:悲しい / s:眠い / space:自動</p>

<h2 id="ff8770df-57ab-4ba1-9f47-3e0fc894fbb4">ライセンスとクレジット</h2>

<p id="817f9b71-a7e9-4446-967e-36d1294c3302">・本リポジトリ：MIT<br/>・顔の挙動・表情ロジックは m5stack-avatar by @meganetaaan（Shinya Ishikawa, MIT, 2018）を参考に再実装。素晴らしい原作に感謝します<br/>・「スタックちゃん / Stack-chan」の名称・キャラクターは @meganetaaan 氏の stack-chan に由来。本リポジトリは個人的な再実装であり、公式の製品ではありません</p>

<h2 id="29590270-87e5-450d-9cac-f74dd309aec8">今後</h2>

<p id="bcb1b8d6-f7b4-437e-a0ff-4b5878bbb662">・Windows 版（Electron ベースで開発中）<br/>・配布版（Developer ID 署名 + notarization）<br/>・App Store 版（.saver を同梱するマネージャアプリ）<br/>・設定 UI（しきい値・色）</p>

<hr id="65519756-184b-40c9-aef9-95d2c1e36e90"/>

<p id="e54f55e5-76cd-4cd7-9473-9a577a7433f9">スクリーンセーバを作ったのは初めてだったけれど、「OS に任せられるところは任せる」と割り切った瞬間に一気に楽になった。放置した Mac がスタックちゃんの顔で、しかも疲れてたり眠そうにしてたりするのは、思っていたよりずっと愛着が湧く。</p>

<p id="9a80b3af-4c87-4879-b96d-919810ba5231">※zennに投稿したものを再利用しています。</p>
