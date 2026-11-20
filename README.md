# HIYOKO Japanese Conversation

Next.js 15 App Router、TypeScript、Tailwind CSS、shadcn/ui、Firebase Authentication、Cloud Firestoreを使ったアプリです。

## セットアップ

1. Firebase Consoleでプロジェクトを作成し、Authenticationの「メール/パスワード」「Google」「Facebook」を有効にして、Cloud Firestoreデータベースを作成します。FacebookログインにはMeta for Developersのアプリ設定も必要です。
2. FirebaseプロジェクトのWebアプリ設定を `.env.local` にコピーします。.env.exampleのFirebase環境変数を設定してください。Geminiを使う場合は、Google AI Studioで取得したキーを `GEMINI_API_KEY` に設定します。このキーはサーバー側でのみ利用します。AuthenticationとFirestoreは同じFirebaseアプリ設定を使用します。
3. ローカル開発時は `localhost` をFirebase Authenticationの許可済みドメインに追加します。

```bash
npm install
npm run dev
```

`.env.local` を設定しない場合も画面は表示されますが、Firebase Auth/Firestoreを取得すると設定が必要である旨のエラーになります。Authは `getFirebaseAuth()`、Firestoreは `getFirebaseFirestore()` を `src/lib/firebase.ts` から利用してください。ログインが成功すると `/levels` に遷移します。Zaloログインは後日実装予定です。

会話画面は `/api/chat` 経由でGemini 3.8 Flashに接続し、教材データに基づくHIYOKO先生のSystem Promptと直近の会話履歴を送ります。`GEMINI_API_KEY` が未設定の場合、API Routeは設定エラーを返します。

`/register` から登録するとFirebase Authenticationにアカウントを作成し、`users/{uid}` に `name`、`email`、`currentLevel`、`goalJlpt`、`createdAt` を保存します。

会話履歴はログイン中のユーザーの `users/{uid}/conversations/{conversationId}` に保存します。`mode`、`messages`、`createdAt`、`updatedAt` を保存し、チャット画面を開いたときに最後に更新した会話を復元します。

会話モードで「会話を終了して採点」を選ぶと、会話履歴をGeminiに渡して文法・語彙・自然さ・会話力を0〜100点で評価します。総合点は4項目の平均を四捨五入して算出し、`users/{uid}/conversationScores/{conversationId}` に各スコアと `createdAt` を保存します。

## 学習進捗とレベル解放

会話の採点結果と、文字起こしができたシャドウイングの採点結果は、それぞれ `users/{uid}/conversationScores/{conversationId}` と `users/{uid}/shadowingScores/{attemptId}` に保存します。進捗の集計は `users/{uid}/progress/summary` に保存します（`progress` をサブコレクションとして使うFirestoreのドキュメントパスです）。

会話回数は採点済みの会話数、シャドウイング回数は保存済みの録音結果数です。同じ会話の保存再試行は同じIDを使うため、回数は重複して増えません。会話平均とシャドウイング平均は、それぞれ直近最大20回のスコアから算出します。Level 2の解放条件は両方の平均が80点以上であることだけで、回数は条件に含みません。達成するとチャットに「Level2 解放」モーダルを表示し、レベル選択画面では平均を `XX / 80` 形式で表示します。Level 2の教材は準備中です。

## 教材データの生成

教材のExcelとWordファイルを `src/data/raw` に配置し、次のコマンドを実行します。

```bash
npm run generate:learning-data
```

第1課〜第10課をまとめた `grammar.json`、`vocabulary.json`、`questions.json` と、検証済みのN5シャドウイング文を収めた `shadowing.json` が `src/data/generated` に生成されます。課ごとの個別JSONは生成しません。
