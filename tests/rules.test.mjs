import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, moveToward, withinRadius, landingResult, missionState, estimatedArrivalSeconds, closestPending } from '../dist/rules.js';

test('distance uses coordinates', () => assert.equal(distance({x:0,y:0},{x:3,y:4}),5));
test('movement obeys speed without overshooting', () => {
  assert.deepEqual(moveToward({x:0,y:0},{x:100,y:0},20,1),{x:20,y:0});
  assert.deepEqual(moveToward({x:95,y:0},{x:100,y:0},20,1),{x:100,y:0});
  assert.throws(()=>moveToward({x:0,y:0},{x:1,y:1},-1,1),RangeError);
});
test('runway proximity includes boundary', () => {
  assert.equal(withinRadius({x:0,y:0},{x:3,y:4},5),true);
  assert.equal(withinRadius({x:0,y:0},{x:3,y:4},4.99),false);
});
test('geometry rejects non-finite coordinates instead of propagating invalid positions', () => {
  assert.throws(() => distance({x:NaN,y:0},{x:1,y:0}), RangeError);
  assert.throws(() => moveToward({x:0,y:0},{x:Infinity,y:0},1,1), RangeError);
  assert.throws(() => withinRadius({x:0,y:0},{x:1,y:NaN},5), RangeError);
});
test('landing requires authorization', () => {
  assert.equal(landingResult(true),'landed');
  assert.equal(landingResult(false),'missed');
});
test('mission reaches win or failure according to counts', () => {
  assert.equal(missionState(0,0,0,8,3),'active');
  assert.equal(missionState(8,0,8,8,3),'victory');
  assert.equal(missionState(2,3,5,8,3),'failure');
  assert.equal(missionState(7,2,9,8,3),'active');
  assert.equal(missionState(7,2,10,8,3),'failure');
  assert.throws(()=>missionState(-1,0,0,8,3),RangeError);
  assert.throws(()=>missionState(1,0,0,8,3),RangeError);
  assert.throws(()=>missionState(0,1,0,8,3),RangeError);
});
test('arrival estimates help prioritize clearance without modifying the simulation', () => {
  assert.equal(estimatedArrivalSeconds({x: 0,y: 0}, {x: 100,y: 0}, 10, 20), 8);
  assert.equal(estimatedArrivalSeconds({x: 98,y: 0}, {x: 100,y: 0}, 10, 20), 0);
  assert.equal(estimatedArrivalSeconds({x: 0,y: 0}, {x: 100,y: 0}, 20), 5);
  assert.throws(() => estimatedArrivalSeconds({x: 0,y: 0}, {x: 1,y: 0}, 0), RangeError);
  assert.throws(() => estimatedArrivalSeconds({x: NaN,y: 0}, {x: 1,y: 0}, 10), RangeError);
  assert.throws(() => estimatedArrivalSeconds({x: 0,y: 0}, {x: 1,y: 0}, 10, -1), RangeError);
});

test('a cleared plane never hides a nearby pending plane from the radar pointer', () => {
  const aircraft = [
    { id: 1, position: { x: 50, y: 50 }, cleared: true },
    { id: 2, position: { x: 56, y: 50 }, cleared: false },
    { id: 3, position: { x: 75, y: 50 }, cleared: false }
  ];
  assert.equal(closestPending(aircraft, { x: 50, y: 50 })?.id, 2);
  assert.equal(closestPending(aircraft, { x: 25, y: 50 }), undefined);
  assert.equal(closestPending([aircraft[0]], { x: 50, y: 50 }), undefined);
  assert.equal(aircraft[1].cleared, false);
});
