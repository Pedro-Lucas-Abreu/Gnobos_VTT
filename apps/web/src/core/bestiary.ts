import type {StatBlock} from "@gnobos/protocol";

// Main attack of common creatures, with numbers from the SRD 5.1 (CC BY 4.0). Speed is in 5 ft cells.
const creature=(name:string,hpMax:number,ac:number,attack:number,damage:string,initiative:number,speed:number):{name:string;stats:StatBlock}=>
  ({name,stats:{hpMax,ac,attack,damage,initiative,speed,range:1}});

export const BESTIARY=[
  creature("Kobold",5,12,4,"1d4+2",2,6),
  creature("Goblin",7,15,4,"1d6+2",2,6),
  creature("Rato gigante",7,12,4,"1d4+2",2,6),
  creature("Bandido",11,12,3,"1d6+1",1,6),
  creature("Hobgoblin",11,18,3,"1d8+1",1,6),
  creature("Lobo",11,13,4,"2d4+2",2,8),
  creature("Esqueleto",13,13,4,"1d6+2",2,6),
  creature("Orc",15,13,5,"1d12+3",1,6),
  creature("Zumbi",22,8,3,"1d6+1",-2,4),
  creature("Carniçal",22,12,4,"2d4+2",2,6),
  creature("Aranha gigante",26,14,5,"1d8+3",3,6),
  creature("Bugbear",27,16,4,"2d8+2",2,6),
  creature("Ogro",59,11,6,"2d8+4",-1,8),
  creature("Urso-coruja",59,13,7,"2d8+5",1,8),
  creature("Troll",84,15,7,"2d6+4",1,6),
];
