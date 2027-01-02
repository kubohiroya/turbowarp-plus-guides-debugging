// SPDX-License-Identifier: MPL-2.0
import {SpriteBuilder, equals, named, when} from '@kubohiroya/turbowarp-plus-guides-template/src/talk-sprite-builder.mjs';
export function createPractice(unit: string, title: string) {
    const b = new SpriteBuilder('debugging-' + unit, title);
    b.variable('得点'); b.variable('確認結果', '未実行');
    const hit = b.message('星を取った');
    // Named blocks let lesson lines point at them: {block: addB, input: VALUE}.
    b.stack([named('key', b.key('d')), b.set('得点', 0), b.send(hit, true), b.say(b.read('得点'))]);
    b.stack([b.receive(hit), named('addA', b.change('得点', 1))], 420, 40);
    b.stack([b.receive(hit), named('addB', b.change('得点', 1))], 420, 250);
    b.stack([named('tkey', b.key('t')), b.set('得点', 0), b.send(hit, true), when(equals(b.read('得点'), 1),
        [b.set('確認結果', '成功')], [b.set('確認結果', '失敗')])], 30, 300);
    b.note('故障入りの練習です。右上の受信スクリプトが採点係A、右下が採点係Bです。Dでは2点、Tでは失敗。Bの加点だけ1→0にするとDは1点、Tは成功になります。',
        {x: 413, y: 404, width: 350, height: 212});
    return {target: b.target, check: {key: 'd', variables: {'得点': 2, '確認結果': '未実行'}}};
}
