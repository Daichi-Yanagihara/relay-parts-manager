# 電力保護リレー装置 用品管理システム

架空の保護リレー装置を対象とした業務支援アプリです。機種・ユニット・用品を登録、検索、編集し、用品から使用先のユニットと機種を逆引きできます。

Next.js App Router、React、TypeScript、Tailwind CSS、Lucide、Zod、Supabase PostgreSQL・Auth・Storage を使用しています。

## 起動と初期設定

1. Node.js 22 LTS 以上を用意し、`npm ci` を実行します。
2. Supabaseに検証用プロジェクトを作成します。SQL Editorで `supabase/migrations/` のSQLをファイル名順に実行し、その後 `supabase/seed.sql` を実行します。Data APIで `public` スキーマを利用できるようにします。
3. Supabase Authentication の Users で、検証用のメールアドレスとパスワードを持つユーザーを作成し、メールを確認済みにします。自己登録とゲストログインを利用する場合は、Authentication で新規サインアップ、メール確認、匿名サインインを有効にします。
4. 管理者が作成したユーザーにはプロフィールも自動で作成されます。検証用アカウントのユーザーIDは、Table Editor の `profiles` で、対象ユーザーUUIDと同じ `id` の行の `user_id` を確認します。

5. `.env.example` を `.env.local` にコピーし、プロジェクトURL、Publishable Key、Secret Key を設定します。Secret Key は認証用メールアドレスの解決に使用するサーバー専用環境変数です。
6. `npm run dev` を実行し、http://localhost:3000 を開きます。ユーザーIDは手順4の値、パスワードは手順3で設定した値です。

DockerとSupabase CLI v3を利用する場合は、`npx supabase start` でローカル環境を起動できます。マイグレーションと架空データは初回起動時に適用されます。APIはポート55321、Studioは55323です。CLIのステータスに表示されるローカル用キーを手順5で使用し、Studioで手順3と4を確認できます。

## ゲストとメール認証

ゲストは機種・ユニット・用品の一覧・詳細・逆引きを閲覧できます。編集、登録、削除、添付資料は登録済みアカウント専用です。ゲスト用の閲覧ポリシーを含む最新のマイグレーションを適用してください。

新規登録した方には8文字の `profiles.user_id` が自動発行されます。登録完了画面にIDと入力したパスワードが表示されます。ユーザーIDはログイン後のアカウントメニューでも確認できます。メール確認後はこのIDとパスワードでログインできます。Supabase の Redirect URLs にアプリの `/auth/callback` を登録してください。ポート3189のローカルアプリでは `http://127.0.0.1:3189/auth/callback` です。本番は `APP_URL` に公開アプリのオリジンを設定します。Supabase の標準メール配信は送信先が制限されるため、一般ユーザー向けにはカスタムSMTPを設定してください。

## 動作確認

- `npm test` でコード、必須項目、数量、単価、LT、重複、検索条件の検証テストを実行します。
- `npm run typecheck` と `npm run build` で型と本番ビルドを確認します。
- 検証用データベースでマイグレーションとサンプル投入後に `supabase/tests/inventory.sql` を実行すると、逆引きの関係、RLS、重複と誤削除の防止、一括更新のロールバックを確認できます。テストの変更はロールバックします。
- 未ログインで `/dashboard` を開くとログイン画面に遷移します。`GET /api/models` では401が返ります。
- `P-001` の詳細から3件の機種・ユニットの組み合わせを確認できます。`P-005` には「使用先なし」と表示されます。
- `M-001` の詳細でユニットとの紐付けと数量を管理できます。既存の紐付けがある状態で機種を削除すると409が返ります。
- ユニットの用品構成編集で数量や行を変更し、保存後にユニット詳細と用品の使用先を確認します。キャンセルで変更は破棄されます。別の画面で先に構成を変更した場合、古い構成の保存は409になります。
- ユニット詳細で4 MiB以下のPDFを登録・差し替えし、ダウンロードします。差し替えで登録日は維持され、更新日が変更されます。
- ログアウト後、保護画面とAPIに再度アクセスして認証要求を確認します。

## データと運用

- ログインはサーバー側でプロフィールのユーザーIDからAuthのUUIDを取得し、管理APIでメールアドレスを解決します。ER図に追加のテーブルやメールアドレスの複製は不要です。
- ユニット編集フォームでは機種IDの小さい順で最初の所属機種を初期選択します。フォームでその所属先を変更しても、残りの紐付けは維持されます。複数機種への追加や個別の解除は機種詳細から行えます。
- 日時は `timestamptz` として保存し、画面上では日本時間で表示します。逆引きの数量はユニット1台あたりの用品数です。
- 添付資料は非公開バケット `unit-documents` に保存し、ダウンロード用URLは60秒有効です。差し替えは新規オブジェクトを保存してからメタデータを切り替えます。処理失敗時は未参照のファイルを削除します。ネットワーク障害などで後処理に失敗した場合は、サーバーログのパスとメタデータの参照状況を確認できます。

## Vercel

GitHubにソースを登録し、Vercelの New Project からリポジトリをインポートします。フレームワークは Next.js を選択し、ローカルと同じ3つの環境変数をデプロイ先環境に設定します。先にSupabase側のマイグレーションとアカウント設定を適用します。デプロイ後、HTTPSのURLからログイン、逆引き、添付資料を確認します。

- [Supabase の Next.js 向け SSR 認証](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase Storage の署名付きダウンロード](https://supabase.com/docs/guides/storage/serving/downloads)
- [Vercel の Next.js デプロイ](https://vercel.com/docs/frameworks/full-stack/nextjs)
- [Vercel Functions のリクエストサイズ上限](https://vercel.com/docs/functions/limitations)
