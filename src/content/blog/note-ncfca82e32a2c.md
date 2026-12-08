---
title: "タブは3つまで。集中のために作ったChrome拡張「3Tabs」開発記"
description: "ブラウザのタブを開きすぎて、結局どれも読んでいない。そんな状態が嫌で、1ウィンドウのタブを3個までに制限するChrome拡張「3Tabs」を作りました。この記事はその実装の記録です。同じようにタブ制限系の拡張を作りたい人の参考になればうれしいです。…"
publishedAt: "2026-06-14T21:34:05.000+09:00"
tags: ["アプリ開発", "chrome拡張機能", "vibecode"]
genres: ["app-development"]
sourceUrl: "https://note.com/nuunnu/n/ncfca82e32a2c"
---

<img alt="" class="article-cover" decoding="async" height="670" src="/blog-media/54ff9d6c07d5600ddab43eac.webp" width="1280"/>

<p id="813d4ceb-f8a1-4033-a89e-f755fd374799">ブラウザのタブを開きすぎて、結局どれも読んでいない。そんな状態が嫌で、1ウィンドウのタブを3個までに制限するChrome拡張「3Tabs」を作りました。この記事はその実装の記録です。同じようにタブ制限系の拡張を作りたい人の参考になればうれしいです。</p>

<p id="188efebb-8c44-4c9e-8d8b-e2e9dd3d6c5e"><strong>Chromeウェブストア</strong></p>

<figure id="43752616-8aa9-4833-922b-97e1bd0303be"><figcaption><a href="https://chromewebstore.google.com/detail/3tabs-tab-limiter/lagdbndhbabfjefhlhbmpncplepiadcc">chromewebstore.google.com/detail/3tabs-tab-limiter/lagdbndhbabfjefhlhbmpncplepiadcc</a></figcaption></figure>

<h2 id="e0a7d3e9-7971-4af4-9a47-2db2392dbdb1">【まず「1tab」を作って失敗した】</h2>

<p id="c7dfe68f-9c9b-48b5-ae69-dd0c006d4d94">実は最初、タブを1つしか開けない「1tab」を作りました。極端な集中ツールのつもりが、想像以上に使いづらかったです。調べものをしながら作業する、リンクを開いて見比べる、といった当たり前の操作が全部できなくなる。1つという制約は思想としては潔いのですが、日常のブラウジングとはまるで噛み合いませんでした。</p>

<p id="e26e0dd5-dd07-4f04-9ced-877357809ab4">その反省から、作業用・参照用・調べもの用くらいでちょうど回る数として「3」に落ち着いたのが3Tabsです。制約はかけたいけれど、生活は壊したくない。そのバランスが3でした。</p>

<h2 id="52629b09-e82a-4763-8924-ebc7f6c4a90f">【全体の仕組み】</h2>

<p id="a7b3f3b9-1a4b-4b92-a048-3d994d9a48ef">やっていることは3ステップだけです。</p>

<ol id="d2a87857-2b26-4f74-83af-726e2391ee59"><li><p id="79a1c682-50ad-40ac-ad73-af929bf611a6">バックグラウンド（service worker）でタブの作成を監視する</p></li><li><p id="9c044eaa-c423-4735-9e32-4f09d2cd451d">4つ目が開かれたら、そのタブを自作の警告ページに差し替える</p></li><li><p id="633a6171-b1ac-45b5-8f4a-948286140eab">警告ページで全タブを一覧表示し、どれを閉じるか選ばせる</p></li></ol>

<p id="6f24aeaa-52b0-4dee-9240-97878729bbfd">ファイルも、設定（manifest.json）、タブ監視（background.js）、選択画面（warning.html/js/css）、初回の言語選択、翻訳テキスト、くらいのシンプルな構成です。</p>

<h2 id="1725a767-a7b5-4e02-99ea-83cb001a0ea6">【タブ数の監視】</h2>

<p id="75c55c3d-370e-45f1-8b0b-4182ad3a1cc7">中心は chrome.tabs.onCreated です。タブが作られるたびに chrome.tabs.query でそのウィンドウのタブ数を数え、3個を超えていたら、開こうとしたタブを自作の警告ページ（warning.html）にURLごと差し替えます。元のURLは originalUrl としてクエリに積んでおき、あとで戻れるようにします。</p>

<p id="6a44d1c0-8f49-490e-bcb3-f6f1d848bcac">実際にハマった・気をつけた点が3つありました。</p>

<p id="1b55857e-3aca-477f-8742-6f98fb631969">ひとつ目。新規タブのURLは作成直後だと空のことがある。onCreated の時点では url がまだ確定しておらず、pendingUrl を見ないと「これから開こうとしているURL」が取れません。両方を見るようにしました。</p>

<p id="3b24e741-8fef-4fa3-8ff3-ab68d734e114">ふたつ目。自分の警告ページもタブとしてカウントされてしまう。差し替え先のページ自体がタブなので、何もしないと無限に反応します。警告ページと言語選択ページのURLを除外して、自分自身には反応しないようにしました。</p>

<p id="6a6c4555-a202-410f-a77f-aed7ec566607">みっつ目。同じタブを二重処理しない。処理済みのタブIDを Set で持っておき、閉じられたら削除する単純な管理にしました。Manifest V3 の service worker は停止・再起動するので、永続化が必要な状態はここに置かない、という割り切りでもあります。</p>

<pre id="6f2e6aa2-e2b1-4d3c-919c-45af227dae89"><code>const tabs = await chrome.tabs.query({ windowId: newTab.windowId });if (tabs.length &lt;= 3) return;const warningUrl = chrome.runtime.getURL('warning.html')

'?originalUrl=' + encodeURIComponent(url);await chrome.tabs.update(newTab.id, { url: warningUrl });</code></pre>

<h2 id="5d01ca73-bfcb-441d-912e-270dbaa09ff8">【選択画面】</h2>

<p id="42e8f298-1e63-4e13-966c-454c5b8809c9">差し替え先の警告ページでは、そのウィンドウの全タブを一覧表示して、ラジオボタンで閉じる対象を選ばせます。意識したのは「迷わせない」こと。各タブのタイトルと、長すぎるURLは省略して並べ、いま開こうとした新しいタブには「このタブを閉じる（元URL: ...）」とラベルを出して、残したいタブを誤って消さないようにしました。</p>

<p id="ad999f5e-ee4a-4cf9-a48e-bc03f87b5eae">地味に効いているのがリアルタイム更新です。選択画面を開いている間にタブが増減することがあるので、変更を購読して一覧を張り替えます。タブ数が3個以下に戻ったら選択画面は役目を終えて、最初に開こうとしていたページに自動で復帰します。</p>

<h2 id="99eb76c5-c464-4891-9400-72ddbffd5cf6">【権限はとにかく絞った】</h2>

<p id="8c910bb0-fac4-4e15-869c-18db727b04d5">一番こだわったのが権限です。タブを扱う拡張は、やろうと思えば閲覧履歴の覗き見もできてしまうので、プライバシーを疑われやすい。だから「必要最小限しか要求しない」を最初の制約にしました。結果、要求している権限は tabs と storage の2つだけです。</p>

<p id="2aa6d5cf-6698-4124-9019-5f1b54ffa59a">tabs は、タブ数を数え、選択画面に一覧を出し、選ばれたタブを閉じるために必要。storage は、初回に選んだ表示言語を覚えておくために使っています。</p>

<p id="bb69259e-5643-4f9f-8f3f-eaa74434a09a">データの収集や外部送信は一切していません。全ページにアクセスするようなホスト権限も要求していないので、各ページの中身を読むこともありません。「タブを数えて、設定を覚えるだけ」に権限を閉じ込めたことで、ストアのプライバシー欄でも「データを収集・使用しない」と表明できています。</p>

<h2 id="f46b74b8-d7fc-4a17-bfb5-b3d9903d35bf">【7言語対応はAIに頼った】</h2>

<p id="5bf1cd97-a060-40dd-ad9b-3e7dd811d399">UIは英語・日本語・中文・한국어・Español・Français・Deutsch の7言語に対応しています。初回に言語を選ばせるか、ブラウザの言語設定から自動判定します。</p>

<p id="86a757f5-36c4-4609-8bf9-63124c7b5b3a">正直に書くと、翻訳そのものはAIに任せました。個人開発で7言語を自前で用意するのは現実的でないので、ここは素直にツールを使った形です。日本語と英語は自分で見て違和感がないか確認しています。</p>

<h2 id="23302941-9620-4922-8762-5adf88a8b3f4">【おわりに】</h2>

<p id="f2b475c6-120e-4c2d-8f04-75a034e62b70">ありがたいことに、3Tabsはすでに50人以上の方に使ってもらえています。自分のために作ったものが誰かの集中の助けになっているのは、素直にうれしいです。</p>

<p id="aa4ef399-06e0-4233-acbf-33f2462d8df8">「1つは縛りすぎ、3つがちょうどいい」という自分の感覚が、同じように悩む人に届けばと思っています。使ってみて感じたことがあれば、ストアのレビューで教えてもらえると、今後の改善の励みになります。</p>

<p id="be849323-3276-434c-9d7a-bfeee89358e7">Chromeウェブストア</p>

<figure id="140eed50-609e-47a9-9633-6029a9efdc99"><figcaption><a href="https://chromewebstore.google.com/detail/3tabs-tab-limiter/lagdbndhbabfjefhlhbmpncplepiadcc">chromewebstore.google.com/detail/3tabs-tab-limiter/lagdbndhbabfjefhlhbmpncplepiadcc</a></figcaption></figure>

<p id="4f21397b-18cc-4770-8ba6-3a58ead772e4"><br/></p>
