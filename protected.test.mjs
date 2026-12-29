import test from 'node:test'
import assert from 'node:assert/strict'
import {checkProtected} from './protected.mjs'

const source=Array.from({length:86},(_,i)=>i%9===0?'':i%7===0?'Repeated row':'Entry '+(i+1))
const slots=[3,8,26,44,73]
const draft=source.map((line,i)=>slots.includes(i+1)?'Revised entry '+(i+1):line)
const text=rows=>rows.join('\n')+'\n'
const check=rows=>checkProtected(text(source),text(rows),slots)

test('86-line positional check masks five editable rows, carries blank lines and reveals no text',()=>{
  const report=check(draft)
  assert.equal(report.ok,true)
  assert.equal(report.lineCount,86)
  assert.equal(report.protectedCount,81)
  assert.deepEqual(report.changed,slots)
  assert.deepEqual(report.violations,[])
  assert.equal(report.comparison,'matches_supplied_baseline')
  assert.equal(report.expectedSha256,report.observedSha256)
  assert.notEqual(report.sourceSha256,report.revisionSha256)
  assert.equal(report.executable,false)
  assert.doesNotMatch(JSON.stringify(report),/Entry|Revised|Repeated/)
  assert.deepEqual(checkProtected(text(source),text(draft),[...slots].reverse()),report)
  for (const n of slots) assert.ok(check(draft.with(n-1,'different')).ok)
})

test('all 81 protected substitutions, 87 blank insertions and 86 single deletions fail',()=>{
  for (let i=0;i<source.length;i++) {
    if (!slots.includes(i+1)) {
      const report=check(draft.with(i,draft[i]+' '))
      assert.equal(report.ok,false)
      assert.deepEqual(report.violations,[i+1])
      assert.equal(report.comparison,'mismatch')
    }
    assert.equal(check(draft.toSpliced(i,1)).status,'line_count_changed')
  }
  for(let i=0;i<=source.length;i++) assert.equal(check(draft.toSpliced(i,0,'')).ok,false)
})

test('changes to final, blank, CRLF and Unicode breaks fail even at editable positions',()=>{
  for (const end of ['\n','\r','\r\n','\u0085','\u2028','\u2029']) {
    assert.ok(checkProtected('a'+end+end,'b'+end+end,[1]).ok)
    assert.equal(checkProtected('a'+end,'b',[1]).ok,false)
    assert.equal(checkProtected('a'+end+'b','c'+(end==='\n'?'\r\n':'\n')+'b',[1]).ok,false)
  }
  assert.equal(checkProtected('a\n\nb','a\n \nb',[]).ok,false)
  assert.equal(checkProtected('a\n\nb','a\nnull\nb',[2]).ok,true)
  assert.equal(checkProtected('é','e\u0301',[]).ok,false)
  assert.equal(checkProtected('','',[]).lineCount,0)
})

test('duplicate, out-of-range, sparse and non-integer positions are rejected',()=>{
  for(const input of [null,{},'1',[0],[-1],[0.9],['1'],[1,1],[NaN],[Infinity],[2],new Array(1)])
    assert.throws(()=>checkProtected('row\n','data\n',input))
  assert.throws(()=>checkProtected('','',[1]))
  assert.throws(()=>checkProtected('\ud800','row',[]))
  assert.throws(()=>checkProtected('hi',null,[]))
})

test('long texts retain positional checks beyond the core stdout length bound',()=>{
  const long='a'.repeat(70000)
  assert.ok(checkProtected(long+'\nA',long+'\nB',[2]).ok)
  assert.equal(checkProtected(long+'\nA',long+'!\nB',[2]).ok,false)
})
