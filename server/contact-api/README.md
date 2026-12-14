# ロリポップ問い合わせAPI（LINE独立）
- `index.php` を saika の公開フォルダ直下の **contact-api/index.php** に設置する。LINE用フォルダは変更しない。
- 公開フォルダ saika/public の一階層上（saika 内・公開ドキュメントルート外）に `wsc-contact-private/config.php` を作成する。private ディレクトリに .htaccess（Require all denied）を設置し、別サイトからもHTTPでアクセスできないことを確認。利用できなければ公開領域外の絶対パスへ変更する。既存フォルダの権限は変更しない。
- config は PHP の return 配列。キーは enabled (初期 false)、to (以前指定されたクラブの受信先)、from (ロリポップで送信可能な実在する自ドメインメール)、rate_key (暗号学的乱数32文字以上)。実値をGitHubに書かない。
- 設置後、PHP構文、HTTPS、許可Originと拒否Origin、OPTIONS、無効入力、受信先、送信元、rateファイルの非公開を確認。enabled=true にして管理者による試験送信を行い、実メール受信を確認した後にPRを公開する。失敗なら enabled=false に戻す。
- mbstring と mb_send_mail が必要。送信成功はメールサーバーへの受付であり到達保証ではない。1 IP 3件/時、全体30件/時、本文3000文字上限、ハニーポット、同意必須。CORSはブラウザ制御でありボット対策の完全な保証ではない。
- 受信先や既存LINEデータを変更しない。受信先確認前に公開しない。旧FormspreeのPR #15/#23 はマージしない。
