import {visitKey,hashKey} from './hospitalops-patient-model.js?v=20261209-smooth1';
export const visitFields=["row_number", "mrn", "registration", "sep_number", "patient_name", "admitted_on", "discharged_on", "source_category", "unit", "payer_name", "payer_group", "claim_tariff", "total_billing", "payer_type_source", "lab_exam_source", "doctor_name", "care_right", "care_class", "company_name", "policy_number", "employee_name", "division", "employee_group", "relationship", "insurance_detail", "total_insurance", "claim_detail", "billing_status", "source_metadata"];
export function visitRecord(row){const result=Object.fromEntries(visitFields.map((f,i)=>[f,row[i]??null]));for(const key of ['admitted_on','discharged_on'])result[key]=result[key]||null;result.source_length=row.length;return result;}
export function visitRow(record){return visitFields.map((f,i)=>[5,6].includes(i)?record[f]||'':record[f]).slice(0,record.source_length||29);}
export function visitEntry(row){return 'visit~'+visitKey(row);}
export function valueRecord(row){const {id,values,...details}=row;return {field_values:values,details};}
export function valueRow(record){return {...record.details,id:record.entity_key,values:record.field_values};}
export function bucketRows(rows,prefix='bucket-'){const buckets=new Map();for(const row of rows){const id=hashKey(Array.isArray(row)?visitKey(row):row.id,prefix);if(!buckets.has(id))buckets.set(id,{id,rows:[]});buckets.get(id).rows.push(row);}return [...buckets.values()];}
