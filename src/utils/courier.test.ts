import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANGLADESHI_COURIERS,
  COURIER_OTHER_OPTION,
  getOrderStatusBadgeClasses,
  getTrackOrderLogistics,
  resolveCourierNameForSave,
  resolveCourierSelection,
} from './courier';

test('BANGLADESHI_COURIERS includes expected courier providers', () => {
  assert.deepEqual(
    [...BANGLADESHI_COURIERS],
    ['Steadfast', 'Pathao', 'RedX', 'Sundarban', 'Paperfly', 'eCourier']
  );
});

test('resolveCourierSelection maps empty, standard, and custom courier names', () => {
  assert.deepEqual(resolveCourierSelection(''), {
    selectedCourier: '',
    customCourier: '',
  });
  assert.deepEqual(resolveCourierSelection('  steadfast '), {
    selectedCourier: 'Steadfast',
    customCourier: '',
  });
  assert.deepEqual(resolveCourierSelection('eCourier'), {
    selectedCourier: 'eCourier',
    customCourier: '',
  });
  assert.deepEqual(resolveCourierSelection('SA Paribahan'), {
    selectedCourier: COURIER_OTHER_OPTION,
    customCourier: 'SA Paribahan',
  });
});

test('resolveCourierNameForSave resolves standard and Other custom courier names', () => {
  assert.equal(resolveCourierNameForSave('', 'Ignored'), '');
  assert.equal(resolveCourierNameForSave('Pathao', 'Ignored'), 'Pathao');
  assert.equal(
    resolveCourierNameForSave(COURIER_OTHER_OPTION, '  Janani Express  '),
    'Janani Express'
  );
  assert.equal(resolveCourierNameForSave(COURIER_OTHER_OPTION, '   '), '');
});

test('getTrackOrderLogistics hides empty sections and exposes trimmed courier & message values', () => {
  const empty = getTrackOrderLogistics({
    courierName: '  ',
    courierTrackingCode: '',
    customerNote: '',
  });
  assert.equal(empty.hasCourierInfo, false);
  assert.equal(empty.hasCustomerNote, false);

  const partial = getTrackOrderLogistics({
    courierName: '  Steadfast ',
    courierTrackingCode: ' STD-849201 ',
    customerNote: '  আমরা অতি শীঘ্রই আপনার পণ্যটি আপনার কাছে পৌঁছে দেওয়ার চেষ্টা করব  ',
  });
  assert.equal(partial.courierName, 'Steadfast');
  assert.equal(partial.courierTrackingCode, 'STD-849201');
  assert.equal(
    partial.customerNote,
    'আমরা অতি শীঘ্রই আপনার পণ্যটি আপনার কাছে পৌঁছে দেওয়ার চেষ্টা করব'
  );
  assert.equal(partial.hasCourierInfo, true);
  assert.equal(partial.hasCustomerNote, true);
});

test('getOrderStatusBadgeClasses returns semantic pill colors for all order statuses', () => {
  assert.match(getOrderStatusBadgeClasses('Pending Approval'), /amber/);
  assert.match(getOrderStatusBadgeClasses('Confirmed'), /blue/);
  assert.match(getOrderStatusBadgeClasses('Packaged'), /blue/);
  assert.match(getOrderStatusBadgeClasses('Shipped'), /blue/);
  assert.match(getOrderStatusBadgeClasses('Delivered'), /emerald/);
  assert.match(getOrderStatusBadgeClasses('Cancelled'), /red/);
});
