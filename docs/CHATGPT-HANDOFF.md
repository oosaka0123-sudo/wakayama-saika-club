# ChatGPTで和歌山雑賀クラブを引き継ぐための作業ガイド

最終確認日：2026-11-30（JST）
この文書は公開情報だけを載せています。パスワード、個人のメールアドレス、秘密鍵は記載しません。

## 1. 最短で編集を再開するには
1. 自分の別のChatGPTチャットで、GitHubアプリ（接続）が利用できることを確認する。同じChatGPTアカウントでも、会話やモードにより使用できる接続機能は異なり得る。
2. 次のリポジトリを指定する: `oosaka0123-sudo/wakayama-saika-club`
3. 新しいChatGPTへ「GitHubの最新mainにあるAGENTS.mdとdocs/CHATGPT-HANDOFF.mdを読んで、編集権限を確認して。対象ページだけ修正→ブランチ→PR→main→Pages公開確認まで実行。パスワードやほかのサイトは触らない」と伝える。
4. GitHubに書き込む権限がない場合は、接続先GitHubアカウントとリポジトリの権限を確認する。**この文書は権限を自動付与しない。**

## 2. 正本と公開先
- GitHub: https://github.com/oosaka0123-sudo/wakayama-saika-club
- `main` が本番公開ソース。
- 本番: https://oosaka0123-sudo.github.io/wakayama-saika-club/
- GitHub Pages の「pages build and deployment」成功を確認してから公開完了とする。
- GitHubの静的HTML/CSS/JSを修正しても、独立して動く `saika.rss7.net`（ロリポップのLINE用API）には反映されない。

## 3. サイト構成・編集箇所

| ページ・機能 | 主なファイル |
|---|---|
| トップ | `index.html`, `css/style.css`, `css/premium.css`, `js/main.js` |
| クラブ紹介 | `about/index.html`, `css/about.css` |
| 釣果情報 | `catch/index.html`, `css/catch.css`, `js/catch.js`, `js/catch-config.js` |
| フォトギャラリー | `gallery/index.html`, `css/gallery.css`, `js/gallery.js`, `assets/photos/`（既存写真）, `assets/gallery-uploads/`（追加写真） |
| 友ヶ島灯台の海況 | `tomogashima/index.html`, `css/tomogashima*.css`, `js/tomogashima*.js` |
| お問い合わせ | `contact/index.html`, `css/contact.css`, `js/contact*.js` |
| 入会案内 | `join/index.html`, `css/join.css` |
| 所在地 | `location/index.html`, `css/location.css` |
| プライバシーポリシー | `privacy/index.html`, `css/privacy.css` |
| 全ページ共通フッター | `js/footer.js` |
| 検索エンジン向け | `sitemap.xml` |

## 4. 現在のデザイン・運用ルール
- 会員に高齢者が多いため、スマートフォンでわかりやすく、操作が簡単なUIを重視する。
- WSCの船ロゴや画像、既存のコンテンツを無断で変更しない。
- ハンバーガーメニューは全ページで同じ8項目（ホーム／クラブ紹介／釣果情報／フォトギャラリー／友ヶ島灯台 海況予報／お問い合わせ／入会案内／所在地・アクセス）。
- 「釣法・対象魚」「年間行事」はページ本文に残し、ハンバーガーメニューに出さない。
- プライバシーポリシーは全ページの共通フッターから開ける。ハンバーガーメニューには加えない。
- 一度の修正で関係ないページや他リポジトリへ波及させない。

## 5. 引き継ぎ時点の状態（必ず最新と突き合わせる）
- 2026-11-30確認時の `main` 最新コミット: `1d2f216c97fea97a18f014552ee1d7008ff946d8`
- このコミットのGitHub Pagesデプロイは成功。
- 旧PR #62（Windy切替修正）、#64（全ページのハンバーガーメニュー統一）、#65（プライバシーポリシー）はマージ済み。
- 未マージDraft PR: #26（LINE釣果投稿）、#23（お問い合わせ受付）、#17（LINE／ロリポップ関連）、#15（Formspree準備）。自動でマージしない。
- お問い合わせフォームの設定 `js/contact-config.js` は `window.WSC_FORM_ENDPOINT = ""` で、受付停止中。
- LINE投稿側の公開API URLは `js/catch-config.js` に記載。ロリポップ管理画面の管理者パスワードの再設定方法は未確定。
- フォトギャラリー1枚目は `assets/photos/21988.jpg` で表示名「釣果の計測風景」。ユーザーから変更希望があったが、何をどう変更するか未確定。依頼内容を確認せず変更しない。
- LINE釣果投稿機能の本番E2E検証は未完了。画面やリンクが存在することだけで「稼働中」と断定しない。

## 写真追加（GitHubのみ）

新しい写真は `assets/gallery-uploads/` 直下へ追加すると、GitHub PagesのJekyllビルド時に既存6枚の後ろへ自動で表示されます。元の写真、LINE用API、ロリポップは変更不要です。画像の登録・承認・公開確認手順は [PHOTO-UPLOAD.md](PHOTO-UPLOAD.md) を参照してください。

## 6. 編集と公開の手順
1. GitHubの最新 `main`、対象ファイル、未マージPRを読む。
2. 依頼の対象ページと既存機能を特定する。内容が不足している場合のみ必要最小限の確認をする。
3. 専用ブランチを作り、変更ファイルを限定する。
4. 静的テスト（HTMLリンク、JS構文、メニュー等）と、可能ならブラウザ動作テストを行う。
5. PRを作り、差分をチェックしてから `main` に反映する。
6. GitHub Pages の対応コミットのデプロイ成功を確認する。
7. 本番ページの表示やタップ操作を可能な限り確認する。テストできない項目は「未確認」と明記する。
8. PR URL、コミットID、本番URLをユーザーに短く報告する。

## 7. 公開の安全・秘密情報
- GitHub公開リポジトリにパスワード、秘密鍵、個人メールアドレスを掲載しない。
- 別アカウントのChatGPTにGitHubを使わせるには、GitHub側でそのアカウントを適切に認証・許可する必要がある。
- 管理者パスワード再設定やロリポップのサーバー設定は静的サイトの編集と別作業。既存の会員情報・釣果・写真を消さない。
- サイトの公開写真・投稿内容には個人情報や肖像の可能性があるため、公開・削除・差し替え時に配慮する。
