import test from 'node:test';
import assert from 'node:assert/strict';
import {formatPayback} from '../lib/payback-format.mjs';
await test('payback distinguishes tiny positive values, zero and missing data',()=>{
 for(const en of [false,true]){
  for(const value of [0.00001,0.0049,0.0099])assert.equal(formatPayback(value,en),en?'< 0.01':'< 0,01');
  assert.equal(formatPayback(0,en),'0');assert.equal(formatPayback(null,en),'—');assert.equal(formatPayback(NaN,en),'—');
  assert.equal(formatPayback(0.01,en),en?'0.01':'0,01');assert.equal(formatPayback(1.234,en),en?'1.23':'1,23');
 }
});

