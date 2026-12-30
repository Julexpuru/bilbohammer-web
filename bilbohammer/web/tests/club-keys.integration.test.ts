import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { changeKey, keyInput } from "@/lib/club-key-service";
import { move } from "@/lib/membership-service";
import { today } from "@/lib/membership";

// Solo PostgreSQL desechable local con el esquema indicado y sin datos reales.
const enabled = process.env.KEY_INTEGRATION === "1" &&
  /^postgresql:\/\/[^/]*@127\.0\.0\.1:\d+\/bh033\?schema=key_test$/.test(process.env.DATABASE_URL ?? "");

it.skipIf(!enabled)("serializa entregas y bajas, conserva el ID y exige continuidad tras reingresar", async()=>{
  const uid = randomUUID();
  const actor = await prisma.user.create({data:{email:uid+"@example.invalid",roles:["ADMIN"]}});
  const n = (await prisma.membershipPeriod.aggregate({_max:{memberNumber:true}}))._max.memberNumber ?? 0;
  const users = await Promise.all([1,2].map(i=>prisma.user.create({data:{
    email:uid+i+"@example.invalid",roles:["SOCIO"],memberships:{create:{memberNumber:n+i}},
    memberRecord:{create:{memberNumber:n+i,firstName:"Prueba",lastName:"Local"}},
  }})));
  const key = await prisma.clubKey.create({data:{reference:uid,state:"available"}});
  const send = (payload:object)=>prisma.$transaction(tx=>changeKey(tx,actor.id,keyInput.parse(payload)));
  const data = {requestId:randomUUID(),action:"deliver",date:today(),keyId:key.id,version:key.version,
    state:"available",reference:"",external:"",reason:"",extra:false};
  const race = await Promise.allSettled(users.map(u=>send({...data,requestId:randomUUID(),userId:u.id,userVersion:u.updatedAt.toISOString()})));
  expect(race.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  const current = ()=>prisma.clubKey.findUniqueOrThrow({where:{id:key.id}});
  const userId = (await current()).holderId!;
  const user = ()=>prisma.user.findUniqueOrThrow({where:{id:userId},include:{memberRecord:true}});
  const member = await user();
  await prisma.$transaction(tx=>move(tx,actor.id,{requestId:randomUUID(),expected:member.memberRecord!.memberNumber,
    operation:{action:"leave",userId,date:today(),version:member.updatedAt.toISOString(),keepEditor:false,reason:null,note:""}}));
  expect(await current()).toMatchObject({state:"due",holderId:userId});
  const {nextNumber} = await import("@/lib/membership-service");
  const expected = await nextNumber(prisma);
  const version = (await user()).updatedAt.toISOString();
  await prisma.$transaction(tx=>move(tx,actor.id,{requestId:randomUUID(),expected,
    operation:{action:"return",userId,date:today(),version,firstName:"Prueba",lastName:"Local",contactEmail:null}}));
  const pending = await current();
  expect(pending.state).toBe("due");
  const keep = {...data,userId,userVersion:(await user()).updatedAt.toISOString(),version:pending.version,action:"keep"};
  await send(keep);
  await send(keep);
  expect(await current()).toMatchObject({state:"held",holderId:userId});
  expect(await prisma.keyMovement.count({where:{keyId:key.id}})).toBe(3);
});
