# 名付け — 夫婦で選ぶ赤ちゃんの名前アプリ

夫婦ふたりでアカウントを作成し、Tinder 風のスワイプで名前の好みを共有。お互いが「好き」とした名前だけがマッチとして表示されます。

**対応プラットフォーム:** iOS / Android（Expo）

## 機能

- **認証** — メールアドレスでのログイン・新規登録（Supabase Auth）
- **ペアリング** — 招待コードでパートナーとペアを作成
- **スワイプ** — 右スワイプで「好き」、左スワイプで「嫌い」
- **マッチ** — ふたりが好きな名前の一覧
- **洗練された UI** — 和のテイストを意識した温かみのあるデザイン

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. Supabase プロジェクトの作成

1. [Supabase](https://supabase.com) でプロジェクトを作成
2. SQL Editor で `supabase/schema.sql` の内容を実行
3. Authentication → Providers で Email を有効化

### 3. 環境変数の設定

```bash
cp .env.example .env
```

`.env` に Supabase の URL と anon key を設定:

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Settings → API から取得できます。

### 4. アプリの起動

```bash
npm start
```

- **iOS:** `i` キー、または Expo Go アプリで QR コードをスキャン
- **Android:** `a` キー、または Expo Go アプリで QR コードをスキャン

## 使い方

1. 夫婦それぞれがアカウントを作成してログイン
2. どちらか一方が「招待コードを発行」し、もう一方がコードを入力してペア成立
3. スワイプタブで名前を左右にスワイプ
4. マッチタブで、ふたりの好みが重なった名前を確認

## 技術スタック

| 項目 | 技術 |
|------|------|
| フレームワーク | Expo (React Native) |
| ルーティング | Expo Router |
| バックエンド | Supabase (Auth + PostgreSQL) |
| スワイプ UI | react-native-gesture-handler + Reanimated |
| フォント | Noto Sans JP |

## プロジェクト構成

```
app/
  (auth)/login.tsx    # ログイン・新規登録
  (main)/
    swipe.tsx         # 名前スワイプ
    matches.tsx       # マッチ一覧
    pair.tsx          # ペア設定
    profile.tsx       # 設定・ログアウト
components/
  SwipeCard.tsx       # スワイプカード
  ui/                 # 共通 UI コンポーネント
contexts/
  AuthContext.tsx     # 認証・ペア状態管理
lib/
  supabase.ts         # Supabase クライアント
  theme.ts            # デザイントークン
supabase/
  schema.sql          # DB スキーマ
```

## ストア公開（本番ビルド）

```bash
npx eas build --platform all
```

[EAS Build](https://docs.expo.dev/build/introduction/) のセットアップが必要です。

## ライセンス

Private
