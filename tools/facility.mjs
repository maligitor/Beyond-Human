import {botany,atriumPlants} from './botany.mjs';
import {energy} from './energy.mjs';
import {objectLab} from './objects.mjs';
import {robotics} from './robotics.mjs';
import {group,section,half} from './model.mjs';
import {atrium,roomShell,horizon} from './architecture.mjs';
export function facility() {
  atrium();
  atriumPlants();
  for(let i=1;i<=4;i++) group([0,0,0],-(i-1)*half,()=>{
    roomShell(i);
    if(i===1)robotics();
    if(i===2)objectLab();
    if(i===3)energy();
    if(i===4)botany();
  });
  horizon();
}
