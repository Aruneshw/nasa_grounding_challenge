/** Approved, bundled developer extensions only. Imported JSON never supplies implementations. */
import type {Circuit,Scenario,Run,Component,Terminal} from './schema';
export interface SolverAdapter {
 id:string;
 version:string;
 capabilities:readonly string[];
 doctor():Promise<{available:boolean;reason:string}>;
 validate(circuit:Circuit,scenario:Scenario):string[];
 run(circuit:Circuit,scenario:Scenario,signal:AbortSignal):Promise<Run>;
}
export interface ComponentDefinition {
 schemaVersion:1;
 kind:string;
 terminals:readonly {name:string;type:'electrical';direction:'bidirectional'}[];
 unit:'Ω'|'F'|'A';
 bounds:{min:number;max:number};
 capability:'supported'|'approximate'|'not-modeled';
 /** Compiled trusted code must lower to the finite linear RC vocabulary or reject. */
 lower(component:Component):Component[];
}
export interface CapacitanceRefinement {
 version:1;
 source:string;
 geometryVersion:string;
 distance_m:number;
 terminalIds:Terminal['id'][];
 matrix_F:number[][];
 uncertainty:string;
 conditions:string;
}
// A future COMSOL/field-solver adapter must validate symmetry, positive definiteness,
// units, node order and provenance before accepting a matrix. No such backend is shipped.
