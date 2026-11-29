import { MAKE_ENDPOINTS } from './make-config.js';
import { createMakeInventory } from './make-api.js';
let remoteInventory;
function remote() {
  if (!remoteInventory) remoteInventory=createMakeInventory({endpoints:MAKE_ENDPOINTS});
  return remoteInventory;
}
export const inventory=Object.freeze({
  list:()=>remote().list(), get:id=>remote().get(id), create:fields=>remote().create(fields),
  update:(id,fields)=>remote().update(id,fields), delete:id=>remote().delete(id)
});
