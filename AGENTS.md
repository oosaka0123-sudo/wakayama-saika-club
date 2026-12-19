# AGENTS.md — 和歌山雑賀クラブ / WSC

このリポジトリは、和歌山雑賀クラブの公開ホームページの正本です。
Codex、Claude Code、ChatGPTなど、編集するAIは**最初にこのファイルと `docs/CHATGPT-HANDOFF.md` を読む**こと。

## 正本・公開先
- Repository: https://github.com/oosaka0123-sudo/wakayama-saika-club
- Default branch: `main`
- Public: https://oosaka0123-sudo.github.io/wakayama-saika-club/
- 技術: 静的HTML/CSS/JavaScript。GitHub Pagesで公開。
- GitHub Pagesの公開ワークフロー名: `pages build and deployment`。実行成功は当該コミットのActionsを確認すること。
- 本番ページ一覧: `index.html`, `about/`, `catch/`, `gallery/`, `tomogashima/`, `contact/`, `join/`, `location/`, `privacy/` の各 `index.html`。

## 作業の原則
1. 依頼されたサイト・機能・ページだけを編集する。他の `rss7.net` サイトやサーフィンサイトには触らない。
2. **着手前に最新 `main` のファイルとコミットを取得**し、既存実装を読んでから変更する。過去のチャットの記述だけで完了扱いしない。
3. できるだけ専用ブランチを作り、変更をコミットしてPRで差分・影響範囲を点検する。問題がないことを確認して `main` に反映する。ユーザーが保留を指示した場合は勝手にマージしない。
4. JS、HTML、CSSの不具合を修正したら関連画面・操作・既存機能を検証する。静的テストと実機ブラウザ検証は区別して報告する。スクリプト差し替え時はキャッシュ対策も検討。
5. `main` へのマージだけでは公開完了としない。対応コミットのGitHub Pages Actionsが `success` か確認する。必要に応じて本番サイトも確認する。未確認は正直に未確認とする。
6. 変更結果は日本語で簡潔に、対象・変更内容・コミット/PR・公開状態・未確認事項を報告する。

## 既存ページの注意点
- ハンバーガーメニューは各ページで共通の**8項目**（ホーム、クラブ紹介、釣果情報、フォトギャラリー、友ヶ島灯台 海況予報、お問い合わせ、入会案内、所在地・アクセス）。「釣法・対象魚」「年間行事」「プライバシーポリシー」はメニューに追加しない。最後のポリシーはフッターだけに設置。
- 共通フッター: `js/footer.js`。変更後は各ページの読み込みURL（キャッシュ識別子）も確認。
- `gallery/index.html` の現状の1枚目は `assets/photos/21988.jpg`（「釣果の計測風景」）。差し替え・削除・並び替えの意図が確定していなければ、勝手に変更しない。
- `catch/index.html`, `js/catch.js`, `js/catch-config.js`: 釣果表示とLINE連携。**公開サイトと投稿APIのホストは異なる**。GitHub PagesへのデプロイはロリポップのPHP/APIを更新しない。投稿のE2E成功は個別確認が必要。
- `contact/index.html`, `js/contact-config.js`, `js/contact-form.js`: お問い合わせフォームは送信先が未設定のため受付準備中。**本物の受取先を確認せず有効化しない**。
- `tomogashima/index.html`: Windyの風・波・海流切替、10日間予報、MIRC/GPV等を維持。天候/潮流データは予測値であり、実測や航行安全を保証しない。
- `privacy/index.html`: LINE投稿の写真・個人情報の扱いを案内。会員写真や連絡先を公開する変更には慎重に対応する。
- 公開写真の権利・本人同意を確認。写真・会員・投稿データを削除する前に、依頼範囲を明確にしてバックアップを検討する。

## セキュリティ
- 管理者パスワード、LINEチャネルシークレット、APIキー、フォーム受信先メールアドレス、認証Cookieを**コミット・Issue・PR本文・チャットの公開リンクに記載しない**。
- アカウント接続、GitHub権限、ロリポップ設定は各利用者・各ChatGPT環境で別途確認。GitHubの書き込み権限が無いのに、更新できたと報告しない。
- フォトギャラリーの新規写真は `assets/gallery-uploads/`（直下のJPEG/PNG/WebP）に登録するだけで、GitHub PagesのJekyllビルド時に既存6枚の後ろへ自動追加される。投稿はブランチ→PR→main→Pages公開確認。公開前に画像を縮小・位置情報を除去し、掲載の了承を確認する。詳しくは `docs/PHOTO-UPLOAD.md`。
- フォトギャラリー編集はGitHub静的サイト側、LINE釣果管理画面は別系統。認証設定や投稿データを無関係な修正で触らない。

## 最初に行う確認
- `main` の先頭コミット・未マージPR・Pages Actionsを確認する。
- `docs/CHATGPT-HANDOFF.md` にある既知の課題を読む。記載の時点以降に変更があればコード・Actionsを優先する。
- ユーザーの今回の修正依頼を確認し、差分を限定して実装する。
