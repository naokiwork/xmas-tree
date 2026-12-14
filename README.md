# 🎄 わたしのクリスマスツリー

ブラウザで遊べるインタラクティブなクリスマスツリー。ビルド不要の静的サイト（HTML / CSS / JS のみ）です。

## あそびかた

- 飾りを選んでツリーをタップ → 飾りつけ（ドラッグで移動、ツリーの外に出すと外れる）
- ⭐ てっぺんの星をタップで点灯
- 💡 ライトでイルミネーション点滅
- 🎁 プレゼントをタップ → クリスマスおみくじ
- 夜空をタップ → 雪がはじける／マウスを動かすと風が吹く／雪は地面に積もる
- ときどき空を飛ぶソリをタップでキャッチ 🎅
- 飾り15個以上 + 星 + ライトで「パーフェクトツリー」
- 🔗 シェア → 飾りつけがURLに入るので、友だちにそのまま送れる
- 飾りつけはブラウザ（localStorage）に自動保存

## ローカルで動かす

```bash
npm install
npm run dev
```

（Node なしなら `python3 -m http.server --directory public` でもOK）

## Cloudflare にデプロイ（GitHub 連携）

### A. Workers（おすすめ）

1. このフォルダを GitHub リポジトリに push
2. Cloudflare ダッシュボード → **Workers & Pages** → **Create** → **Import a repository**
3. リポジトリを選ぶ。設定はデフォルトのままでOK
   - Build command: （空欄）
   - Deploy command: `npx wrangler deploy`
4. **Deploy** → `https://xmas-tree.<あなたのサブドメイン>.workers.dev` で公開

以後、`main` ブランチに push するたびに自動デプロイされます。

### B. Pages を使う場合

Workers & Pages → Create → **Pages** → Connect to Git で、
- Framework preset: None
- Build command: （空欄）
- Build output directory: `public`

## 構成

```
public/
  index.html   画面
  style.css    見た目
  app.js       動き（ツリー・雪・音・保存・シェア）
wrangler.jsonc Cloudflare Workers の設定
```
