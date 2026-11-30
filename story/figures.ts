import type {Figure} from '../scripts/visual.ts';

export const figures = {
  "reproduce": {title: "一つの入力から調べる", type: "flow",
    cards: [["操作", "D キーを 1 回押す"], ["再現", "得点が 0 になり、星を 1 個取得"], ["観察", "期待 1 点／実際 2 点"]]},
  "find": {title: "検索結果の区別", type: "flow",
    cards: [["作品検索", "「得点」で探す"], ["読む処理", "表示に使う"], ["書き換える処理", "得点を増やす"]]},
  "pause": {title: "通過した処理を追う", type: "flow",
    cards: [["D キー", "星を 1 個取った状態を再現"], ["一つ目の加点", "得点が 0 → 1"], ["二つ目の加点", "得点が 1 → 2"]]},
  "repair": {title: "変更する箇所を一つに", type: "flow",
    cards: [["変更前", "+1 と +1"], ["修正", "採点係 B の値を 1 → 0"], ["同じ操作で確認", "D キーで +1"]]},
  "regression": {title: "テストの三つの部分", type: "flow",
    cards: [["準備", "得点 = 0"], ["操作", "加点処理を 1 回"], ["期待", "得点 = 1 なら T で成功を表示"]]},
  "handoff": {title: "調査記録の書き方", type: "compare",
    cards: [["再現", "D キーで星 1 個の取得を再現"], ["修正", "二重になった加点を整理"], ["確認", "D で 1 点、T で成功を表示"]]},
} satisfies Record<string, Figure>;
