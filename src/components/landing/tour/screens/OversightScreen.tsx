import React from 'react';
import { BILLING_EXAMPLE } from '../../content/siteFacts';
import { Row, ScreenFrame } from './screenParts';

export function OversightScreen() {
  return (
    <ScreenFrame title="Billing">
      <dl>
        <Row label="Call length" value={`${BILLING_EXAMPLE.seconds} seconds`} />
        <Row label="Billed" value={`${BILLING_EXAMPLE.minutes} minutes`} />
        <Row label="Starter charge" value={`₹${BILLING_EXAMPLE.chargeInr}`} />
        <Row label="Invoice" value="With GST" />
      </dl>
    </ScreenFrame>
  );
}
