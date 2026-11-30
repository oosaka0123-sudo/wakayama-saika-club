# 和歌山雑賀クラブ 公式ホームページ（WSC）

和歌山雑賀クラブの公開ホームページのソースコードです。

- **公式サイト**：https://oosaka0123-sudo.github.io/wakayama-saika-club/
- **本番ソース**：`main` ブランチ
- **構成**：静的 HTML / CSS / JavaScript + GitHub Pages
- **主要ページ**：クラブ紹介、釣果情報、フォトギャラリー、友ヶ島海況予報、お問い合わせ、入会案内、所在地、プライバシーポリシー

## 別のChatGPTでサイトを編集する場合

最初に **[AGENTS.md](AGENTS.md)** と **[ChatGPT引き継ぎガイド](docs/CHATGPT-HANDOFF.md)** を読んでください。

新しいチャットへの開始文：

> GitHubリポジトリ `oosaka0123-sudo/wakayama-saika-club` を開き、最新mainの `AGENTS.md` と `docs/CHATGPT-HANDOFF.md` を読んでください。まず編集権限・最新コミット・公開状況を確認し、私が指定するページだけを修正してください。変更はブランチ→PR→mainへ反映し、GitHub Pagesのデプロイ成功を確認してください。秘密情報と別サイトは触らないでください。

**重要**：このREADME自体がChatGPTにGitHubの編集権限を与えるわけではありません。利用するChatGPT側でGitHubの接続と書き込み権限が必要です。

## 公開管理
GitHub Pagesの公開はGitHub Actionsの「pages build and deployment」で確認できます。
ロリポップのLINE投稿APIはこのGitHub Pagesサイトとは別に運用されます。公開ソースに管理者パスワードや秘密鍵を登録しないでください。
