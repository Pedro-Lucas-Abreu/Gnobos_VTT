import {validatePoiScene} from "./validate.ts";
export const puzzleScene=validatePoiScene({
  schemaVersion:1,id:"sala-da-lua",points:[
    {id:"puzzle",kind:"puzzle",position:{x:2,y:2},range:1,visibility:"public",label:"Pedestal",publicText:"O que ilumina a noite?",gmNotes:"Se o grupo emperrar, mostre a gravura.",
      condition:{type:"answer",value:"lua"},actions:[{type:"reveal",poiId:"chest"},{type:"message",text:"Uma gaveta se abre."}],once:true},
    {id:"chest",kind:"chest",position:{x:3,y:2},range:1,visibility:"hidden",label:"Baú de pedra",publicText:"Um pequeno baú.",gmNotes:"Não revelar antes do pedestal.",actions:[{type:"grantItem",itemId:"chave-prata"}],once:true},
    {id:"door",kind:"door",position:{x:5,y:2},range:1,visibility:"public",label:"Porta antiga",publicText:"A fechadura espera uma chave.",gmNotes:"Saída norte.",
      condition:{type:"all",conditions:[{type:"hasItem",itemId:"chave-prata"}]},actions:[{type:"consumeItem",itemId:"chave-prata"},{type:"open",poiId:"door"}],once:true}
  ]
});
