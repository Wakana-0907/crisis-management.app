# 危機管理ゲーム（仮）

自分で選んで進む紙芝居風の場面で「危ない目にあう」を安全に体験して、危機管理を学ぶゲームです。
対象は小中学生と高校生。HTML / CSS / JavaScript だけで動きます（インストール不要）。

## 動かし方

`index.html` をダブルクリックするだけで動きます。
場面データを書き換えたら、ブラウザを再読み込みしてください。

## フォルダ

```
index.html               ← 画面の骨組み。場面を足したら script の1行を足す
css/style.css            ← 見た目（色はパステルパレット）
js/
  config.js              ← 設定（相棒キャラ、制限時間など）
  storage.js             ← きろく・図鑑の保存（この端末のブラウザの中だけ）
  text.js                ← ふりがな・年齢の出し分け
  engine.js              ← ゲームの流れ（選ぶ → ストップ → 巻き戻し）と、書き間違いチェック
  review.js              ← 復習テストを作る（AI担当が差し替える場所）
  pet.js                 ← 育てるキャラ（ごはん・まんぷく・きれい・レベル）
  ui.js                  ← 画面
  main.js                ← 起動
data/
  signs.js               ← 「危ないサイン」の一覧（図鑑・復習テストのもと）
  scenarios/*.js         ← 場面（サンプル: sns-01.js, traffic-01.js）
assets/img/              ← 場面の画像を入れる
```

## ゲームの流れ

1. 場面が出る（絵 + ナレーション）
2. 「どうする？」を、制限時間内に選ぶ
3. 危ない選択 → 危ない展開の場面 → **ストップ！** → 相棒が解説 → 選ぶ場面まで巻き戻し
4. 安全な選択 → 次の場面へ。最後まで行くとエンディング
5. 復習テスト（ひっかかったサインを優先して出題）
6. 見つけたサインが図鑑にたまる

### キャラを育てる（ホーム画面）

- 安全な選択肢を選ぶと、**ごはん**がもらえる（同じ場面では1回の挑戦につき1個。やりなおしでもOK）
- ホームで **ごはんをあげる** と「まんぷく」が増える。ごはんを5個たべるとレベルアップ
- **おふろ = 復習テスト**。見つけたサインの問題が出て、正解するとごはん、終わると「きれい」が増える（全部まちがえても少しは増える）
- 「まんぷく」「きれい」は、**時間がたつと減る**（アプリを開いたときにまとめて計算）
- どちらかが減りすぎると、ホーは**元気をなくす**（色がうすくなるだけ。**死なない**。ごはんとおふろで元気になる）
- まちがえても、ゲージは減らない
- 数字は `js/config.js` の `pet` で変えられる。画像は `pet.images` に状態ごと（happy / normal / weak / faint）に指定できる
- デモ用：ブラウザのコンソールで `CM.pet.fastForward(24)`（24時間たったことにする）→ 再読み込み。`CM.pet.reset()` で最初から

## 場面の追加方法

1. `data/scenarios/` に新しいファイルを作る（`sns-01.js` をコピーすると早いです）
2. `index.html` の「場面を追加したら、ここに1行足す」の下に、`<script>` を1行足す
3. ブラウザで開く。**書き間違いがあると、ホーム画面の上に黄色い表示で教えてくれます**

### 最小の例

```js
CM.register({
  id: 'example-01',            // 他と重ならない名前
  title: '場面のタイトル',
  category: 'ネット・SNS',
  ages: ['junior', 'senior'],  // junior = 小中学生 / senior = 高校生
  emoji: '📱',
  color: '#AEBFD3',            // カードの色（パレットから）
  start: 'a1',                 // 最初の場面

  scenes: {
    a1: {                       // ① 選ぶ場面
      image: 'assets/img/example-a1.png',  // 無ければ emoji が出る
      emoji: '💬',
      narration: 'ナレーション',
      timeLimit: 10,            // 秒（省略すると config.js の値）
      choices: [
        { text: '危ない選択肢', danger: true, sign: 'secret', next: 'a1d' },
        { text: '安全な選択肢', next: 'a2' },
      ],
      onTimeout: { next: 'a1t', sign: 'rush' },  // 時間切れの先（省略すると同じ場面をやりなおし）
    },
    a1d: {                      // ② 危ない展開 → ストップ！
      emoji: '😨',
      narration: '危ない展開の様子',
      stop: { explain: '相棒の解説（どこが危なかったか）' },
    },
    a2: {                       // ③ 選ぶ場面のない場面は next で進む
      narration: '…',
      next: 'a3',
    },
    a3: {                       // ④ エンディング
      narration: '…',
      end: { result: 'safe', message: 'ひとことメッセージ' },
    },
  },
});
```

### 場面のかたち一覧

| キー | 意味 |
| --- | --- |
| `image` / `emoji` / `bg` | 絵 / 絵が無いとき出す絵文字 / 背景色 |
| `narration` | ナレーション。`\n` で改行 |
| `choices` | 選択肢（**2〜4個**。危ない選択肢は何個あってもよい）。`text`・`next`、危ない選択肢は `danger: true` と `sign` が必要 |
| `timeLimit` / `onTimeout` | 制限時間（秒）/ 時間切れ先 `{ next, sign }` |
| `stop` | ストップ！の場面。`explain` が必須。`sign`・`delay`（ms）も書ける |
| `rewindTo` | 巻き戻し先の場面（省略すると直前に選んだ場面） |
| `next` | 選択肢のない場面の次 |
| `end` | エンディング。`result`・`message`・`title`・`buddy` |

### 年齢で文章を変える・ふりがな

- 同じ流れで文章だけ変えたいときは `{ junior: '…', senior: '…' }` と書く（`narration` / `text` / `explain` / `message` で使えます）
- ふりがなは `漢字《かんじ》` と書く（小中学生向けの文章に）

## 「危ないサイン」を足す

`data/signs.js` に追加します。サインは図鑑になり、復習テストのもとにもなります。

```js
'my-sign': {
  name: '名前', icon: '🔎', color: '#BEB3CB',
  desc: 'どんなサインか（相棒のことばで）',
  examples: [                  // 復習テスト用：同じサインを別の場面で
    { ages: ['senior'], situation: '場面の文章',
      options: [ { text: '危ない行動', ok: false }, { text: '正しい行動', ok: true } ],
      explain: '解説' },
  ],
},
```

`situation` のかわりに `situations: ['文1', '文2', '文3']` と書くと、**選択肢は同じまま、問題文だけ**を出し分けます。前回出したものと同じ（例題・問題文）は、ほかにあれば避けます。何番目が出たかは、きろくの `example` / `variant` に残ります。選択肢は、どの問題文にも合う書き方にしてください（例：「車にのる」より「ついていく」）。

## 画像の入れ方

`assets/img/` に置いて、場面の `image: 'assets/img/ファイル名.png'` と書くだけです。
画像の読み込みに失敗したときは、`emoji` の表示に自動でもどります。
**AIで作った画像は、先に作って保存しておく**のがおすすめです（プレイ中に毎回作ると遅く、キャラの見た目もずれます）。

## AI担当へ：復習テストをAIで作る

`js/review.js` が、ルールで復習テストを作っています。AIに差し替えるときは、どこかのファイルで次のように登録してください（`index.html` の `main.js` の前に読み込む）。

```js
CM.hooks.makeReview = async function (ctx) {
  // ctx.scenario     : 遊んだ場面（ホームの「おふろ」から来たときは null）
  // ctx.bath         : おふろ（見つけたサインぜんぶが対象）なら true
  // ctx.age          : 'junior' か 'senior'
  // ctx.missedSigns  : ひっかかったサインの id（先頭ほど先に出したい）
  // ctx.metSigns     : その場面に出てくるサインの id（おふろのときは、見つけたサインの id）
  // ctx.records      : これまでの全きろく
  // 返す形:
  return [
    { sign: 'secret', situation: '場面の文章',
      options: [ { text: '…', ok: false }, { text: '…', ok: true } ],
      explain: '相棒の解説' },
  ];
};
```

エラーになったり、空の配列を返したりしたときは、自動でルール版にもどります。
子ども向けなので、AIが出した文章は **出す前に人が確認** できる形がおすすめです。

## データ担当へ：きろくの形

`localStorage` に保存されます（キーは `cm.` で始まる）。「きろく」画面から JSON で書き出せます。

| `type` | 中身 |
| --- | --- |
| `decision` | `scenarioId` `sceneId` `age` `attempt` `choiceIndex` `danger` `sign` `timedOut` `ms`（選ぶまでの時間） |
| `stop` | `scenarioId` `sceneId` `age` `attempt` `sign` |
| `review` | `scenarioId`（おふろのときは `null`） `source`（`ending` か `bath`） `age` `sign` `example`（例題の番号） `variant`（問題文の番号） `correct` `ms` |
| `finish` | `scenarioId` `age` `stops` `signs` `result` |
| `pet` | `action`：`earn`（ごはんをもらった `n`）/ `feed`（あげた `hunger`）/ `bath`（`correct` `total` `gain`） |

どれにも `ts`（時刻）が付きます。名前や端末の情報は保存していません。

## 言葉づかいのルール（みんなで揃えたい）

- 目的は「怖がらせる」ことではなく「自分で判断できるようになる」こと
- ひっかかっても、**悪いのはだます側**。解説では本人を責めない
- 危ない展開は、**危なくなる直前**で止める（こわい描写はしない）
- 小中学生向けは、やさしい言葉とふりがな。高校生向けは、実際に近い文面で

## 作業の分け方

場面やサインを足すだけなら、`data/` の中のファイルと、`index.html` の `<script>` 1行だけを触れば足ります。
`js/` の中（ゲームの流れ・画面）を変えたいときは、基盤担当に声をかけてください。
