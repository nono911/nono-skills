// FigCraft Desktop often anchors to a frame. Resolve from the artwork, never
// from the ID suggested by the agent. A frame's children are shallow summaries.
import {createHash} from 'node:crypto';

const fields=['id','type','name','characters','visible','absoluteBounds','children','interactions'];
export const getNode=(client,id)=>client.run('node.get',{id,fields});
const inside=({x,y},b)=>b && x>=b.x && x<=b.x+b.width && y>=b.y && y<=b.y+b.height;
const isText=n=>n.type==='TEXT' || typeof n.characters==='string';

export async function resolveTarget(client,pin){
  const hits=[], padding=[];
  const cache=new Map();
  async function layer(id){
    if(!cache.has(id)){
      if(cache.size>=80)throw Error('Pin hierarchy too complex; inspect manually');
      cache.set(id,await getNode(client,id));
    }
    return cache.get(id);
  }
  const complete=n=>typeof n.characters==='string' && typeof n.visible==='boolean' ? n : layer(n.id);
  async function visit(parent,depth){
    if(depth>24)throw Error('Pin hierarchy too complex; inspect manually');
    const children=[];
    for(let child of parent.children??[]){
      if(!child.type || !child.absoluteBounds){
        child=await layer(child.id);
      }
      if(child.visible!==false)children.push(child);
    }
    const labels=children.filter(isText);
    for(const summary of children){
      if(!inside(pin,summary.absoluteBounds))continue;
      const child=isText(summary) ? await complete(summary) : await layer(summary.id);
      if(child.visible===false || !inside(pin,child.absoluteBounds))continue;
      if(isText(child))hits.push(child);
      else if(child.childCount || child.children?.length)
        await visit(child,depth+1);
      else if(child.interactions?.length){
        // A flat button may have a separate backing rectangle and text layer.
        const b=child.absoluteBounds;
        for(const label of labels){
          const l=label.absoluteBounds;
          if(!l || !inside(l,b) || !inside({x:l.x+l.width,y:l.y+l.height},b))continue;
          const full=await complete(label);
          if(full.visible!==false && JSON.stringify(full.interactions)===JSON.stringify(child.interactions))padding.push(full);
        }
      }
    }
    if(labels.length===1 && (parent.interactions?.length ||
      (['COMPONENT','INSTANCE','FRAME','GROUP'].includes(parent.type) &&
        (depth>0 || parent.id!==pin.frame) && !children.some(n=>n.childCount)))){
      const full=await complete(labels[0]);
      if(full.visible!==false)padding.push(full);
    }
  }
  const root=await getNode(client,pin.anchor??pin.frame);
  if(root.visible===false)return null;
  if(isText(root))return root;
  await visit(root,0);
  const unique=new Map((hits.length?hits:padding).map(n=>[n.id,n]));
  return unique.size===1 ? unique.values().next().value : null;
}

export function fingerprint(layer){
  if(!layer)return 'ambiguous';
  const {id,name,characters,absoluteBounds,interactions}=layer;
  return createHash('sha256').update(JSON.stringify([id,name,characters,absoluteBounds,interactions])).digest('hex');
}
