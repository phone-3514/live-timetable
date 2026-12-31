# Live Timetable コネクタ

Claude から Live Timetable のイベントを読み書きするための MCP サーバー。Vercel に置き、1 人で使う前提。

- **つなぎ方**: `npm install` のあと `npm run setup`。表示された URL を Claude の設定 → コネクタ → カスタムコネクタを追加 に貼る。
- **イベントを増やす・切り替える**: Claude に「コード xxxxxxxx のイベントを追加して」「〇〇に切り替えて」と言う。設定や登録のやり直しはいらない。
- **鍵を作り直す(URL が漏れたとき)**: もう一度 `npm run setup`。前と同じルームコードを入れれば、追加したイベントの一覧は残る。前の URL は使えなくなるので、Claude 側も登録し直す。
- **コードを変えたとき**: `npm test` のあと `npm run deploy`。アプリ(`../src`)のロジックをまとめて載せているので、時刻計算や自動配置などを変えたときも必要。GitHub への push では更新されない。

## しくみ

- アプリのストア(`../src/store`)を画面なしで動かし、アプリと同じ操作を呼ぶ。結果は Firestore の `rooms/{コード}` に書く。
- URL に含まれる鍵が唯一の認証。環境変数は `FIREBASE_PROJECT_ID` / `ROOM_CODE` / `CONNECTOR_SECRET`(任意で `APP_URL`)。
- `ROOM_CODE` は最初につなぐイベント。追加したイベントの一覧と既定のイベントは `rooms/{ROOM_CODE}--events` に置く。
- 変更の直前の状態を `rooms/{コード}--undo-0`〜`9` に、下見の結果を `rooms/{コード}--proposal` に置く。セキュリティルールの変更はいらない。
- 却下済み一覧・個人メモ・申請前メモ・時間シミュレーターの設定は、アプリを使っている端末にしか保存されていないので扱えない。
