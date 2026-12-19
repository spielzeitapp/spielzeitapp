export type MatchMedia={id:string;tournamentId:string;matchKey:string;tournamentName:string;matchName:string;kind:'photo'|'video';capturedAt:number;second?:number;name:string;blob:Blob};
const dbName='sz-private-match-media-v1',storeName='files';
export const mediaMaxBytes=100*1024*1024;
export function mediaKind(file:Pick<File,'type'|'name'|'size'>):'photo'|'video'{
 if(file.size<=0||file.size>mediaMaxBytes)throw new Error('Datei ist leer oder größer als 100 MB. Bitte einen kürzeren Clip wählen.');
 if(file.type.startsWith('image/')||(!file.type&&/\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)))return 'photo';
 if(file.type.startsWith('video/')||(!file.type&&/\.(mov|mp4|webm|m4v)$/i.test(file.name)))return 'video';
 throw new Error('Bitte ein Foto oder Video auswählen.');
}
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 if(typeof indexedDB==='undefined'){reject(new Error('Lokaler Medienspeicher ist nicht verfügbar.'));return}
 const request=indexedDB.open(dbName,1);
 request.onupgradeneeded=()=>{const store=request.result.createObjectStore(storeName,{keyPath:'id'});store.createIndex('byTournament','tournamentId');};
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error??new Error('Medienspeicher nicht verfügbar.'));
 request.onblocked=()=>reject(new Error('Medienspeicher ist durch ein anderes Fenster blockiert.'));
})}
async function run<T>(mode:IDBTransactionMode,fn:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await openDb();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction(storeName,mode);const req=fn(tx.objectStore(storeName));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error??req.error??new Error('Speichern fehlgeschlagen.'));tx.onabort=()=>reject(tx.error??new Error('Speichern abgebrochen.'));})}finally{db.close()}}
export const saveMatchMedia=(item:MatchMedia)=>run('readwrite',s=>s.put(item));
export const removeMatchMedia=(id:string)=>run('readwrite',s=>s.delete(id));
export async function listMatchMedia(tournamentId?:string,matchKey?:string):Promise<MatchMedia[]>{
 const rows=await run('readonly',s=>tournamentId?s.index('byTournament').getAll(tournamentId):s.getAll()) as MatchMedia[];
 return rows.filter(x=>!matchKey||x.matchKey===matchKey).sort((a,b)=>b.capturedAt-a.capturedAt);
}
