const S=['得点','確認結果'];
const fix=t=>[{block:t.set('addB','VALUE',0)}];
export const settings={columns:1};
export const results={
 'debugging-reproduce':{'practice-1':{expect:{"得点":2},caption:'何度実行しても2点（期待は1点）',alt:'Dを1回実行した後も、もう一度実行した後も、得点は2。',show:['得点'],do:[['key','d'],['wait',300],['snap','1回目のD'],['key','d'],['wait',300],['snap','もう一度D']]}},
 'debugging-pause':{'practice-3':{expect:{"得点":2},caption:'採点係Bの前で1秒待つと、1点ずつ増えるのが見える',alt:'採点係Bの帽子の下に「1秒待つ」が赤い枠で入っている。Dの直後の得点は1、1秒後は2。',show:['得点'],
  edit(t){const w=t.make('control_wait',{DURATION:[1,[5,'1']]});t.after(t.blocks.addB.parent,t.mark(w));return [{script:t.blocks[w].parent}]},do:[['key','d'],['wait',400],['snap','Dの直後'],['wait',1200],['snap','1秒後']]}},
 'debugging-repair':{'practice-1':{expect:{"得点":1},caption:'Bの加点を0にした後は1点',alt:'採点係Bの「得点を0ずつ変える」が赤い枠。Dを実行した後の得点は1。',show:['得点'],
  edit(t){t.set('addB','VALUE',0);return [{script:t.blocks.addB.parent}]},do:[['key','d'],['wait',300],['snap','Dを実行した後']]}},
 'debugging-regression':{'practice-3':{expect:{"得点":1,"確認結果":"成功"},caption:'直した後は、同じTで成功に変わる',alt:'採点係Bの「得点を0ずつ変える」が赤い枠。Tを実行した後、得点は1、確認結果は成功。',show:S,
  edit(t){t.set('addB','VALUE',0);return [{script:t.blocks.addB.parent}]},do:[['key','t'],['wait',300],['snap','Tを実行した後']]}},
 'debugging-handoff':{'practice-1':{expect:{"得点":1,"確認結果":"成功"},caption:'記録に書く結果：Dで1点、Tで成功',alt:'採点係Bの「得点を0ずつ変える」が赤い枠。Dの後は得点1、Tの後は確認結果が成功。',show:S,
  edit(t){t.set('addB','VALUE',0);return [{script:t.blocks.addB.parent}]},do:[['key','d'],['wait',300],['snap','Dの後'],['key','t'],['wait',300],['snap','Tの後']]}},
};
