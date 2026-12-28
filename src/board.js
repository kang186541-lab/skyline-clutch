// Rankings are per device and per mode. Equal runs keep submission order.
export const cleanTag = value => String(value).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);
export const legalTag = value => typeof value==='string' && /^[A-Z0-9]{3}$/.test(value);
const valid = r => r && legalTag(r.tag) && Number.isSafeInteger(r.score) && r.score>=0 && r.score<=100000 &&
  Number.isInteger(r.accuracy) && r.accuracy>=0 && r.accuracy<=100 &&
  (r.avg===null || (Number.isInteger(r.avg)&&r.avg>=0&&r.avg<=45000)) &&
  ['B','A','S','S+'].includes(r.grade);
const compact = ({tag,score,accuracy,avg,grade}) => ({tag,score,accuracy,avg,grade});
export function sortBoard(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(valid).map(compact).sort((a,b)=>
    b.score-a.score || b.accuracy-a.accuracy || (a.avg??Infinity)-(b.avg??Infinity)
  ).slice(0,10);
}
export function place(list,run) {
  if (!valid(run)) throw new TypeError('Invalid run');
  const board=sortBoard(list);
  const rank=1+board.filter(row=>row.score>run.score ||
    (row.score===run.score && (row.accuracy>run.accuracy ||
    (row.accuracy===run.accuracy && (row.avg??Infinity)<=(run.avg??Infinity))))).length;
  return {board:sortBoard([...board,run]),rank};
}
export function createStore(storage,seed=null) {
  let persistent=!!storage;
  const cache=new Map();
  const key=mode=>'skyline.v1.'+(seed===null?'live':'seed.'+seed)+'.'+mode;
  function read(mode) {
    const k=key(mode);
    if (persistent) {
      try {
        const raw=storage.getItem(k);
        let list=[];
        try {list=JSON.parse(raw||'[]');} catch { /* Repair malformed records on next save. */ }
        cache.set(k,sortBoard(list));
      } catch {persistent=false;}
    }
    return sortBoard(cache.get(k));
  }
  function record(mode,row) {
    const result=place(read(mode),row);
    const k=key(mode);
    cache.set(k,result.board);
    if (persistent) {
      try {storage.setItem(k,JSON.stringify(result.board));} catch {persistent=false;}
    }
    return result;
  }
  return {read,record,get persistent(){return persistent;}};
}
