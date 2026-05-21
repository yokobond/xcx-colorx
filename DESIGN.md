# ColorX 拡張機能 設計書

## 概要

Scratch の色情報を数値として取得・変換するための Xcratch 拡張機能。  
scratch-editor の `RenderWebGL`, `Drawable`, `Color` ユーティリティの既存実装を活用し、  
ステージ上のピクセル色を RGB/HSV で取り出すブロックを提供する。

---

## ブロック一覧

### カテゴリ 1: RGB/HSV 成分取得

| # | ブロック | タイプ | 説明 |
|---|---------|--------|------|
| 1 | `[COLOR] の [COMPONENT▼]` | Reporter | 色パラメータから指定成分の値を返す |

> - `COLOR` 入力は `ArgumentType.COLOR` を使用。Scratch のカラーピッカーで指定可能。
> - カラーピッカー（#RRGGBB形式）だけでなく、本拡張機能の `rgbToColor` や `hsvToColor` が生成する **A（不透明度）を含んだ Scratch Color 数値表現（ARGB 32bit整数）** をそのまま引数として受け取り、正しく `A` の値を抽出できます。
> - `COMPONENT` メニュー: `R`, `G`, `B`, `H`, `S`, `V`, `A`（不透明度）
> - 全成分 0–100（R/G/B は `value / 255 * 100`、H は `h / 360 * 100`、A は `a / 255 * 100` でスケール）

### カテゴリ 2: コスチューム下の色（中央値）

| # | ブロック | タイプ | 説明 |
|---|---------|--------|------|
| 7 | `コスチューム下の色の [COMPONENT]` | Reporter | コスチュームの不透明ピクセルの下にあるステージ色を収集し、各成分の中央値を返す |
| 7.5 | `コスチュームの [COLOR] の下の色の [COMPONENT]` | Reporter | コスチューム内の特定の色の直下にあるステージ色を収集し、各成分の中央値を返す。一致するピクセルがない場合は全体が透明のときと同じく回転中心座標の背景色（フォールバック）を返す |

> **COMPONENT** メニュー (カテゴリ2共通): `R`, `G`, `B`, `H`, `S`, `V`

**アルゴリズム:**

#### コスチューム下の色の [COMPONENT]
0. 自スプライトが ghost >= 100 または bounds が null（コスチューム完全透明）の場合
   → 回転中心座標の色を sampleColor3b で1点サンプルし、その成分を返す（フォールバック）
1. renderer から自身の drawableID の bounds を取得
2. bounds 内 of 各ピクセル (x, y) を走査
3. drawable.isTouching(point) で自スプライトの不透明部分を判定
4. 不透明部分のピクセルについて、自分を除いた候補 drawables の色を
   RenderWebGL.sampleColor3b() で取得（RGB、ghost エフェクト考慮済み）
5. 各ピクセルの RGB を HSV に変換
6. H/S/V 各チャンネルをソートし、中央値を計算（H は円環中央値）
7. 要求された成分が RGB なら HSV→RGB 逆変換して返す

#### コスチュームの [COLOR] の下の色の [COMPONENT]
0. 自スプライトが ghost >= 100 または bounds が null の場合
   → 回転中心座標の色を sampleColor3b で1点サンプルし、その成分を返す（フォールバック）
1. renderer から自身の drawableID の bounds を取得
2. bounds 内の各ピクセル (x, y) を走査
3. `sampleColor4b` を用いて、自スプライトの該当座標のピクセル色（ghost効果適用前。マスク `~ghostMask` を使用）をサンプリング
4. サンプリングされた自ピクセルが、指定された `COLOR` と近似一致（上位6ビットが一致かつアルファ値 > 0）するか判定
5. 一致するピクセルについて、自分を除いた候補 drawables の色を `RenderWebGL.sampleColor3b()` で取得
6. 一致する座標が1つも存在しない場合
   → 回転中心座標の色を sampleColor3b で1点サンプルし、その成分を返す（フォールバック）
7. 収集したステージ色を HSV に変換し、ソートして中央値を算出して返す

> [!NOTE]
> **ghost エフェクトの扱い:**
> - `sampleColor3b` は内部で `Drawable.sampleColor4b` → `EffectTransform.transformColor` を経由し、
>   候補 Drawable の ghost エフェクトを**自動的に反映**したアルファブレンディングを行う（追加実装不要）。
> - 自スプライトの ghost >= 100（完全透明）時は `isTouching` が全ピクセルで true を返すが
>   見えないスプライトに意味がないため、回転中心の1点サンプルにフォールバックする。

### カテゴリ 3: RGB ↔ HSV 変換

| # | ブロック | タイプ | 説明 |
|---|---------|--------|------|
| 8 | `R [R] G [G] B [B] 不透明度 [A] を色にする` | Reporter | RGBA値 → Scratch 色番号に変換 |
| 9 | `H [H] S [S] V [V] 不透明度 [A] を色にする` | Reporter | HSVA値 → Scratch 色番号に変換 |
| 10 | `R [R] G [G] B [B] の [H▼/S▼/V▼]` | Reporter | RGB → HSV 各成分を取得 |
| 11 | `H [H] S [S] V [V] の [R▼/G▼/B▼]` | Reporter | HSV → RGB 各成分を取得 |

> メニューは変換先の成分のみに限定（不要な選択肢を排除）

---

## 内部アーキテクチャ

### Runtime / Renderer へのアクセス

```
this.runtime                        → scratch-vm Runtime
this.runtime.renderer               → RenderWebGL インスタンス
this.runtime.renderer._allDrawables → Drawable 配列
util.target.drawableID              → 自スプライトの Drawable ID
```

### 参考にする既存実装

```mermaid
graph TD
    A[scratch3_sensing.js<br>touchingColor] -->|Cast.toRgbColorList| B[cast.js]
    A -->|target.isTouchingColor| C[rendered-target.js]
    C -->|renderer.isTouchingColor| D[RenderWebGL.js]
    D -->|Drawable.sampleColor4b| E[Drawable.js]
    D -->|RenderWebGL.sampleColor3b| F[color blending]
    B -->|Color.decimalToRgb| G[color.js]
    G -->|Color.rgbToHsv / hsvToRgb| G
```

### 色変換の流れ（scratch-editor 実装）

| 関数 | ファイル | 役割 |
|------|---------|------|
| `Cast.toRgbColorList(value)` | [cast.js](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-vm/src/util/cast.js#L89-L92) | Scratch 色引数 → `[r, g, b]` 配列 |
| `Cast.toRgbColorObject(value)` | [cast.js](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-vm/src/util/cast.js#L99-L110) | Scratch 色引数 → `{r, g, b, a}` オブジェクト |
| `Color.decimalToRgb(decimal)` | [color.js](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-vm/src/util/color.js#L45-L51) | 10進数色 → `{r, g, b, a}` |
| `Color.rgbToHsv(rgb)` | [color.js](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-vm/src/util/color.js#L165-L183) | RGB → HSV (h: 0-360, s: 0-1, v: 0-1) |
| `Color.hsvToRgb(hsv)` | [color.js](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-vm/src/util/color.js#L103-L158) | HSV → RGB |
| `Color.rgbToDecimal(rgb)` | [color.js](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-vm/src/util/color.js#L85-L87) | RGB → 10進数色 |

### コスチューム下の色取得 — 実装戦略

scratch-editor の `isTouchingColor` ([RenderWebGL.js:L775-L841](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-render/src/RenderWebGL.js#L775-L841)) は：
1. `_candidatesTouching()` で自分以外の可視 Drawable 候補を取得
2. `_touchingBounds()` で走査範囲を決定
3. 各ピクセルで `drawable.isTouching(point)` で自スプライトの不透明判定（ghost 無視）
4. `RenderWebGL.sampleColor3b(point, candidates, color)` で背景色をサンプリング（**ghost 考慮済み**）

> [!TIP]
> **`sampleColor3b` は ghost を自動考慮する。**
> 内部で `Drawable.sampleColor4b` → [EffectTransform.transformColor](file:///Users/ky/Documents/workspace/xcratch/scratch-editor/packages/scratch-render/src/EffectTransform.js#L110-L116) を経由し、
> 各候補 Drawable の ghost エフェクトを適用してアルファブレンディングする。
> ColorX 側での追加ブレンディング実装は不要。

ColorX ではこの仕組みをベースに、**ghost フォールバック + 色収集 + HSV中央値計算**を行う：

```javascript
// 擬似コード
colorBelowCostume(args, util) {
    const component = args.COMPONENT; // 'R','G','B','H','S','V','A'
    const renderer = this.runtime.renderer;
    const drawableID = util.target.drawableID;
    const drawable = renderer._allDrawables[drawableID];
    const target = util.target;

    // 候補 = 自分以外の可視drawable
    const candidates = renderer._candidatesTouching(drawableID, renderer._visibleDrawList);
    const bounds = renderer._touchingBounds(drawableID);

    // ── フォールバック: ghost >= 100 または コスチューム完全透明 ──
    // 見えないスプライトは走査しても意味がないので、回転中心の色を1点サンプル
    const ghostValue = target.effects.ghost; // 0–100
    if (ghostValue >= 100 || bounds === null) {
        const point = [target.x, target.y]; // 回転中心（Scratch座標）
        const color = new Uint8ClampedArray(3);
        RenderWebGL.sampleColor3b(point, candidates, color);
        const rgb = {r: color[0], g: color[1], b: color[2]};
        return componentFromRgb(rgb, component); // 0–100 スケール
    }

    drawable.updateCPURenderAttributes();

    // ── 通常パス: コスチュームの不透明領域を走査 ──
    const rgbColors = [];
    const point = [0, 0];
    const color = new Uint8ClampedArray(3);

    // パフォーマンス制御: ピクセル数が多い場合は間引きサンプリング
    const MAX_SAMPLES = 10000;
    const totalPixels = bounds.width * bounds.height;
    const step = Math.max(1, Math.ceil(Math.sqrt(totalPixels / MAX_SAMPLES)));

    for (let y = bounds.bottom; y <= bounds.top; y += step) {
        for (let x = bounds.left; x <= bounds.right; x += step) {
            point[0] = x;
            point[1] = y;
            if (drawable.isTouching(point)) {
                // sampleColor3b は候補の ghost を自動考慮
                RenderWebGL.sampleColor3b(point, candidates, color);
                rgbColors.push([color[0], color[1], color[2]]);
            }
        }
    }

    if (rgbColors.length === 0) return 0;

    // HSV 空間で中央値を計算
    const medianHSV = computeMedianHSV(rgbColors);
    return getMedianComponent(medianHSV, component);
}

// 2. コスチューム内の特定の色を調べる場合
colorBelowCostumeColor(args, util) {
    const component = args.COMPONENT; // 'R','G','B','H','S','V'
    const matchColor = Cast.toRgbColorList(args.COLOR); // [r, g, b]
    const renderer = this.runtime.renderer;
    const drawableID = util.target.drawableID;
    const drawable = renderer._allDrawables[drawableID];
    const target = util.target;

    const candidates = renderer._candidatesTouching(drawableID, renderer._visibleDrawList);
    const bounds = renderer._touchingBounds(drawableID);

    // ── フォールバック: ghost >= 100 または コスチューム完全透明 ──
    const ghostValue = target.effects.ghost;
    if (ghostValue >= 100 || bounds === null) {
        const point = [target.x, target.y];
        const color = new Uint8ClampedArray(3);
        RenderWebGL.sampleColor3b(point, candidates, color);
        const rgb = {r: color[0], g: color[1], b: color[2]};
        return componentFromRgb(rgb, component);
    }

    drawable.updateCPURenderAttributes();

    const rgbColors = [];
    const point = [0, 0];
    const selfColor = new Uint8ClampedArray(4);
    const color = new Uint8ClampedArray(3);

    // 自ピクセルの色判定時は ghost 影響を除外するため、ghostマスクのみ無効化して sampleColor4b を呼ぶ
    const ghostMask = 1 << 3;
    const mask = ~ghostMask;

    const MAX_SAMPLES = 10000;
    const totalPixels = bounds.width * bounds.height;
    const step = Math.max(1, Math.ceil(Math.sqrt(totalPixels / MAX_SAMPLES)));

    for (let y = bounds.bottom; y <= bounds.top; y += step) {
        for (let x = bounds.left; x <= bounds.right; x += step) {
            point[0] = x;
            point[1] = y;

            drawable.sampleColor4b(point, mask, selfColor);
            if (selfColor[3] > 0) { // 完全透明ピクセルは除外
                const rMatch = Math.abs(selfColor[0] - matchColor[0]) < 4;
                const gMatch = Math.abs(selfColor[1] - matchColor[1]) < 4;
                const bMatch = Math.abs(selfColor[2] - matchColor[2]) < 4;

                if (rMatch && gMatch && bMatch) {
                    RenderWebGL.sampleColor3b(point, candidates, color);
                    rgbColors.push([color[0], color[1], color[2]]);
                }
            }
        }
    }

    // ── フォールバック: 一致する色が見つからなかった場合 ──
    if (rgbColors.length === 0) {
        const fallbackPoint = [target.x, target.y];
        RenderWebGL.sampleColor3b(fallbackPoint, candidates, color);
        const rgb = {r: color[0], g: color[1], b: color[2]};
        return componentFromRgb(rgb, component);
    }

    const medianHSV = computeMedianHSV(rgbColors);
    return getMedianComponent(medianHSV, component);
}
```
```

> [!WARNING]
> `renderer._candidatesTouching` や `renderer._visibleDrawList` は private API。
> scratch-editor のバージョンアップで変更される可能性がある。
> Xcratch の scope 内で管理されているため、追従は可能。

> [!IMPORTANT]
> **パフォーマンス懸念**: 大きなスプライトの全ピクセルを走査すると重くなる。
> サンプリング間引き（例: 2px ごと）やキャッシュ戦略の検討が必要。

### 中央値計算（HSV 空間）

RGB で収集した色を HSV に変換してから中央値を計算する。  
HSV 空間での中央値は、色相の変化に対してより自然な代表色を返す。

> [!WARNING]
> **色相 (H) は 0–360° の円環構造**であるため、単純なソートでは正しい中央値が得られない。
> 例: `[0, 1, 358, 359]` の単純中央値 → `(1+358)/2 = 179.5`（青緑）← **真逆の色！**
> 正解は `359.5 ≈ 0°`（赤）付近でなければならない。

#### 色相の円環中央値 — 最大ギャップ法

**原理**: 円環上でデータが集中している弧と、データが無い最大の隙間（ギャップ）を見つける。
ギャップの直後を基準点として全角度を展開（unwrap）し、通常の中央値を計算してから元に戻す。

```mermaid
graph LR
    A["① ソート"] --> B["② 最大ギャップ検出"]
    B --> C["③ 基準点で展開 (unwrap)"]
    C --> D["④ 通常の中央値"]
    D --> E["⑤ 元に戻す (wrap)"]
```

**具体例**: `[0, 1, 358, 359]`

```
① ソート: [0, 1, 358, 359]
② ギャップ: 0→1=1, 1→358=357★, 358→359=1, 359→0(回り込み)=1
   最大ギャップ = 357°（1と358の間）
③ 基準点 = ギャップ直後 = 358°
   展開: 358→0, 359→1, 0→2, 1→3 → [0, 1, 2, 3]
④ 中央値 = (1+2)/2 = 1.5
⑤ 元に戻す: (1.5 + 358) % 360 = 359.5° ≈ 赤 ✅
```

#### 実装コード

```javascript
/**
 * 線形（非円環）中央値
 * S, V など通常の数値に使用
 */
function linearMedian(arr) {
    if (arr.length === 0) return 0;
    arr.sort((a, b) => a - b);
    const mid = Math.floor(arr.length / 2);
    return (arr.length % 2)
        ? arr[mid]
        : Math.round((arr[mid - 1] + arr[mid]) / 2);
}

/**
 * 円環中央値（最大ギャップ法）
 * H（色相 0–360）に使用
 * @param {number[]} angles - 0–360 の角度配列
 * @returns {number} 円環上の中央値（0–360）
 */
function circularMedian(angles) {
    if (angles.length === 0) return 0;
    if (angles.length === 1) return angles[0];

    const sorted = [...angles].sort((a, b) => a - b);

    // 隣接する角度間のギャップを計算し、最大ギャップを見つける
    let maxGap = 0;
    let maxGapIdx = -1;
    for (let i = 0; i < sorted.length; i++) {
        const next = (i + 1) % sorted.length;
        const gap = (next === 0)
            ? (360 - sorted[i] + sorted[0])   // 末尾→先頭の回り込み
            : (sorted[next] - sorted[i]);
        if (gap > maxGap) {
            maxGap = gap;
            maxGapIdx = i;
        }
    }

    // 最大ギャップ直後の角度を基準点にする
    const refIdx = (maxGapIdx + 1) % sorted.length;
    const refAngle = sorted[refIdx];

    // 基準点からの相対角度に展開 (0–360 範囲に正規化)
    const unwrapped = sorted.map(h => {
        let diff = h - refAngle;
        if (diff < 0) diff += 360;
        return diff;
    });

    // 展開後は通常のソート＆中央値でOK
    unwrapped.sort((a, b) => a - b);
    const mid = Math.floor(unwrapped.length / 2);
    const medianVal = (unwrapped.length % 2)
        ? unwrapped[mid]
        : (unwrapped[mid - 1] + unwrapped[mid]) / 2;

    // 元の角度に戻す
    return (medianVal + refAngle) % 360;
}

/**
 * RGB色の配列からHSV空間で中央値を計算
 */
function computeMedianHSV(rgbColors) {
    const n = rgbColors.length;
    if (n === 0) return {h: 0, s: 0, v: 0};

    // RGB → HSV 変換
    const hsvColors = rgbColors.map(([r, g, b]) =>
        Color.rgbToHsv({r, g, b})
    );

    return {
        h: circularMedian(hsvColors.map(c => c.h)),             // 円環中央値
        s: linearMedian(hsvColors.map(c => Math.round(c.s * 100))), // 線形中央値
        v: linearMedian(hsvColors.map(c => Math.round(c.v * 100)))  // 線形中央値
    };
}

/**
 * 中央値HSVから要求された成分を0–100スケールで返す
 */
function getMedianComponent(medianHSV, component) {
    if (['H', 'S', 'V'].includes(component)) {
        return component === 'H'
            ? Math.round(medianHSV.h / 360 * 100)
            : medianHSV[component.toLowerCase()];
    }
    if (component === 'A') {
        return 100; // コスチューム下の色に不透明度は N/A、常に100
    }
    // RGB が要求された場合は HSV→RGB 逆変換
    const rgb = Color.hsvToRgb({
        h: medianHSV.h,
        s: medianHSV.s / 100,
        v: medianHSV.v / 100
    });
    const key = component.toLowerCase();
    return Math.round(rgb[key] / 255 * 100);
}
```

> [!TIP]
> **なぜ最大ギャップ法か？**
> - 円環平均（`atan2(Σsin, Σcos)`）は外れ値に弱い
> - 最大ギャップ法は、データの「集中している弧」を正しく検出し、そこでの中央値を求める
> - 計算量は O(n log n)（ソート支配）で十分軽量

---

## ブロック定義（getInfo）

```javascript
getInfo() {
    return {
        id: 'colorx',
        name: 'ColorX',
        blockIconURI: blockIcon,
        blocks: [
            // ── カテゴリ 1: 色の成分取得 ──
            {
                opcode: 'colorComponent',
                blockType: BlockType.REPORTER,
                text: '[COLOR] の [COMPONENT]',
                arguments: {
                    COLOR: { type: ArgumentType.COLOR, defaultValue: '#ff0000' },
                    COMPONENT: { type: ArgumentType.STRING, menu: 'COMPONENT_MENU', defaultValue: 'R' }
                }
            },
            '---',
            // ── カテゴリ 2: コスチューム下の色 ──
            {
                opcode: 'colorBelowCostume',
                blockType: BlockType.REPORTER,
                text: 'コスチューム下の色の [COMPONENT]',
                arguments: {
                    COMPONENT: { type: ArgumentType.STRING, menu: 'COMPONENT_NO_A_MENU', defaultValue: 'R' }
                }
            },
            {
                opcode: 'colorBelowCostumeColor',
                blockType: BlockType.REPORTER,
                text: 'コスチュームの [COLOR] の下の色の [COMPONENT]',
                arguments: {
                    COLOR: { type: ArgumentType.COLOR, defaultValue: '#ff0000' },
                    COMPONENT: { type: ArgumentType.STRING, menu: 'COMPONENT_NO_A_MENU', defaultValue: 'R' }
                }
            },
            '---',
            // ── カテゴリ 3: 色の合成 ──
            {
                opcode: 'rgbToColor',
                blockType: BlockType.REPORTER,
                text: 'R [R] G [G] B [B] 不透明度 [A] を色にする',
                arguments: {
                    R: { type: ArgumentType.NUMBER, defaultValue: 100 },
                    G: { type: ArgumentType.NUMBER, defaultValue: 0 },
                    B: { type: ArgumentType.NUMBER, defaultValue: 0 },
                    A: { type: ArgumentType.NUMBER, defaultValue: 100 }
                }
            },
            {
                opcode: 'hsvToColor',
                blockType: BlockType.REPORTER,
                text: 'H [H] S [S] V [V] 不透明度 [A] を色にする',
                arguments: {
                    H: { type: ArgumentType.NUMBER, defaultValue: 0 },
                    S: { type: ArgumentType.NUMBER, defaultValue: 100 },
                    V: { type: ArgumentType.NUMBER, defaultValue: 100 },
                    A: { type: ArgumentType.NUMBER, defaultValue: 100 }
                }
            },
            '---',
            // ── カテゴリ 3: 色空間変換 ──
            {
                opcode: 'rgbToHsvComponent',
                blockType: BlockType.REPORTER,
                text: 'R [R] G [G] B [B] の [HSV_COMPONENT]',
                arguments: {
                    R: { type: ArgumentType.NUMBER, defaultValue: 255 },
                    G: { type: ArgumentType.NUMBER, defaultValue: 0 },
                    B: { type: ArgumentType.NUMBER, defaultValue: 0 },
                    HSV_COMPONENT: { type: ArgumentType.STRING, menu: 'HSV_MENU', defaultValue: 'H' }
                }
            },
            {
                opcode: 'hsvToRgbComponent',
                blockType: BlockType.REPORTER,
                text: 'H [H] S [S] V [V] の [RGB_COMPONENT]',
                arguments: {
                    H: { type: ArgumentType.NUMBER, defaultValue: 0 },
                    S: { type: ArgumentType.NUMBER, defaultValue: 100 },
                    V: { type: ArgumentType.NUMBER, defaultValue: 100 },
                    RGB_COMPONENT: { type: ArgumentType.STRING, menu: 'RGB_MENU', defaultValue: 'R' }
                }
            }
        ],
        menus: {
            COMPONENT_MENU: {
                acceptReporters: true,
                items: ['R', 'G', 'B', 'H', 'S', 'V', 'A']
            },
            COMPONENT_NO_A_MENU: {
                acceptReporters: true,
                items: ['R', 'G', 'B', 'H', 'S', 'V']
            },
            RGB_MENU: {
                acceptReporters: true,
                items: ['R', 'G', 'B']
            },
            HSV_MENU: {
                acceptReporters: true,
                items: ['H', 'S', 'V']
            }
        }
    };
}
```

---

## 値の範囲仕様

全成分を **0 – 100** に統一する。Scratch ユーザーにとって直感的で覚えやすい。

| 成分 | 範囲 | 内部変換 |
|------|------|----------|
| R（赤） | 0 – 100 | `Math.round(r / 255 * 100)` |
| G（緑） | 0 – 100 | `Math.round(g / 255 * 100)` |
| B（青） | 0 – 100 | `Math.round(b / 255 * 100)` |
| H（色相） | 0 – 100 | `Math.round(h / 360 * 100)` |
| S（彩度） | 0 – 100 | `Math.round(s * 100)` |
| V（明度） | 0 – 100 | `Math.round(v * 100)` |
| A（不透明度） | 0 – 100 | `Math.round(a / 255 * 100)` |

逆変換（入力 0–100 → 内部値）：

| 成分 | 内部変換 |
|------|----------|
| R, G, B | `value / 100 * 255` |
| H | `value / 100 * 360` |
| S, V | `value / 100` |
| A | `value / 100 * 255` |

> [!NOTE]
> scratch-editor 内部は R/G/B: 0–255, H: 0–360, S/V: 0–1 だが、
> ColorX ではすべて 0–100 で統一してユーザーに提供する。
> `rgbToColor`, `hsvToColor`, `rgbToHsvComponent`, `hsvToRgbComponent` の入力も全て 0–100 で受け取る。

> [!WARNING]
> **アルファ値（A=0）に関する Scratch VM の制約と回避策:**
> Scratch の標準的な色情報（10進数）はアルファチャンネルを持たないため、`scratch-vm` の `Color.decimalToRgb` 内部では「アルファ値が 0 の場合は不透明（255）として扱う」という強制変換処理 (`a > 0 ? a : 255`) がハードコードされています。
> これにより、`rgbToColor` や `hsvToColor` で A=0（完全透明）を指定して 10進数色を生成すると、VM側で完全に不透明な色（A=100相当）に書き換えられてしまう仕様上の問題があります。
> **対策**: ColorX では、色生成ブロックで計算されたアルファ値（0-255）が `0` になる場合、内部的に強制的に `a = 1` に補正して Scratch 数値色を出力します。これにより VM 側の強制変換処理を回避でき、`colorComponent` で再度 A 成分を取得した際は `Math.round(1 / 255 * 100) = 0` となり、見た目も計算上の整合性も完全に保たれます。

> [!NOTE]
> **入力値の範囲外クランプ（丸め）処理:**
> RGB, H, S, V, A 各成分の入力値として 0 未満、または 100 を超える値が指定された場合（例: `-50` や `150`）、変換計算が行われる前に自動的に `0` ～ `100` の範囲内にクランプ（丸め）されます。これにより、意図しない色相の反転や、Scratch 内部計算でのオーバーフロー・アンダーフローを確実に防止します。

---

## ファイル構成

```
xcx-colorx/
├── src/
│   └── vm/
│       └── extensions/
│           └── block/
│               ├── index.js           ← メイン拡張クラス（全面書き換え）
│               ├── color-utils.js     ← RGB↔HSV 変換、HSV空間での中央値計算ユーティリティ
│               ├── translations.json  ← 多言語対応（日本語・英語）
│               └── block-icon.png     ← アイコン（既存流用 or 新規）
└── test/
    └── colorx.test.js                 ← ユニットテスト
```

---

## 実装の優先順位

1. **Phase 1** — カテゴリ 1 & 3（色の分解・変換）：純粋な数値計算のみ
2. **Phase 2** — カテゴリ 2（コスチューム下の色中央値）：renderer API アクセスが必要
3. **Phase 3** — パフォーマンス最適化、テスト、翻訳整備

---

## 未決事項・検討ポイント

> [!IMPORTANT]
> 以下の点について方針を決定する必要があります：

1. ~~**中央値 vs 平均値**~~ → ✅ 中央値に決定
2. ~~**サンプリング解像度**~~ → ✅ `MAX_SAMPLES = 10000` で動的に step を計算
3. ~~**ghost エフェクト**~~ → ✅ 決定済み
4. ~~**HSV の S/V 範囲**~~ → ✅ 0–100 に決定
5. ~~**ブロックの粒度**~~ → ✅ メニュー方式に決定

✅ **全件決定済み — 実装フェーズへ移行可能**
