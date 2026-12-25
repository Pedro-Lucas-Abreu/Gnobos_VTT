import {encodeAppearanceId} from "./ref.ts";
import {animationFrame,composeCharacter,FRAME_MS} from "./pixels.ts";
import type {PixelRect} from "./pixels.ts";
import type {Direction,ModularAppearance,Motion} from "./appearance.ts";

export type Composition=readonly Readonly<PixelRect>[];

/** Bounded least-recently-used cache of composed frames, shared by avatars that look alike. */
export function createCompositionCache(limit=256){
  if(!Number.isSafeInteger(limit)||limit<1)throw new RangeError("Invalid cache limit");
  const entries=new Map<string,Composition>();
  return {
    get size(){return entries.size;},
    frame(appearance:ModularAppearance,direction:Direction,motion:Motion,timeMs:number):Composition{
      const index=animationFrame(motion,timeMs);
      const key=`${encodeAppearanceId(appearance)}|${direction}|${motion}|${index}`;
      const hit=entries.get(key);
      if(hit){entries.delete(key);entries.set(key,hit);return hit;}
      const made=Object.freeze(composeCharacter(appearance,direction,motion,index*FRAME_MS[motion]).map(r=>Object.freeze(r)));
      entries.set(key,made);
      if(entries.size>limit)entries.delete(entries.keys().next().value!);
      return made;
    }
  };
}
