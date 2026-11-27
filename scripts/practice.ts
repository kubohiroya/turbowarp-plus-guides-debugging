import {createHash} from 'node:crypto';
import {strToU8} from 'fflate';

function addSprite(project: any, files: Record<string, Uint8Array>, layer: number,
  name: string, blocks: Blocks, size = 50, variables = {}) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><path d="M30 2 37 21 58 22 42 36 48 57 30 45 12 57 18 36 2 22 23 21Z" fill="#ffc857" stroke="#ad6b20" stroke-width="2"/></svg>';
  const assetId = createHash('md5').update(svg).digest('hex'), md5ext = assetId + '.svg';
  files[md5ext] = strToU8(svg);
  project.targets.splice(1, 0, {isStage: false, name, variables, lists: {}, broadcasts: {},
    blocks, comments: {}, currentCostume: 0,
    costumes: [{name: '星', assetId, md5ext, dataFormat: 'svg', rotationCenterX: 30, rotationCenterY: 30}],
    sounds: [], volume: 100, layerOrder: layer, visible: false, x: 0, y: 0, size,
    direction: 90, draggable: false, rotationStyle: "don't rotate"});
}

type Blocks = Record<string, unknown>;

function script(blocks: Blocks, id: string, opcode: string, next: string | null,
  parent: string | null, inputs = {}, fields = {}, position?: [number, number], shadow = false) {
  blocks[id] = {opcode, next, parent, inputs, fields, shadow, topLevel: !!position,
    ...(position ? {x: position[0], y: position[1]} : {})};
}
const text = (s: string) => [1, [10, s]];
const number = (n: number) => [1, [4, String(n)]];
const value = (label: string, id: string) => [3, [12, label, id], [10, '']];

export function addPractice(project: any, files: Record<string, Uint8Array>, layer: number) {
  const stage = project.targets.find((target: any) => target.isStage);
  const score = {VARIABLE: ['得点', 'practice-score']};
  const result = {VARIABLE: ['確認結果', 'practice-result']};
  const star = {BROADCAST_OPTION: ['星を取った', 'practice-star']};
  stage.variables['practice-score'] = ['得点', 0];
  stage.variables['practice-result'] = ['確認結果', ''];
  const b = stage.blocks;
  script(b, 'practice-reset', 'event_whenflagclicked', 'practice-reset-score', null, {}, {}, [40, 490]);
  script(b, 'practice-reset-score', 'data_setvariableto', 'practice-reset-result', 'practice-reset', {VALUE: number(0)}, score);
  script(b, 'practice-reset-result', 'data_setvariableto', null, 'practice-reset-score', {VALUE: text('')}, result);
  stage.broadcasts['practice-star'] = '星を取った';
  for (const [key, x] of [['d', 40], ['t', 380]] as const) {
    const hat = 'practice-' + key, reset = hat + '-reset', send = hat + '-send';
    script(b, hat, 'event_whenkeypressed', reset, null, {}, {KEY_OPTION: [key, null]}, [x, 650]);
    script(b, reset, 'data_setvariableto', send, hat, {VALUE: number(0)}, score);
    script(b, send, 'event_broadcastandwait', key === 't' ? 'practice-check' : null, reset,
      {BROADCAST_INPUT: [1, [11, '星を取った', 'practice-star']]});
  }
  script(b, 'practice-check', 'control_if_else', null, 'practice-t-send',
    {CONDITION: [2, 'practice-equals'], SUBSTACK: [2, 'practice-pass'], SUBSTACK2: [2, 'practice-fail']});
  script(b, 'practice-equals', 'operator_equals', null, 'practice-check',
    {OPERAND1: value('得点', 'practice-score'), OPERAND2: number(1)});
  script(b, 'practice-pass', 'data_setvariableto', null, 'practice-check', {VALUE: text('成功')}, result);
  script(b, 'practice-fail', 'data_setvariableto', null, 'practice-check', {VALUE: text('失敗')}, result);
  for (const [name, suffix] of [['採点係A', 'a'], ['採点係B', 'b']]) {
    const blocks: Blocks = {}, hat = 'debug-' + suffix + '-start', add = 'debug-' + suffix + '-add';
    script(blocks, hat, 'event_whenbroadcastreceived', add, null, {}, star, [40, 40]);
    script(blocks, add, 'data_changevariableby', null, hat, {VALUE: number(1)}, score);
    addSprite(project, files, layer++, name, blocks);
  }
}
