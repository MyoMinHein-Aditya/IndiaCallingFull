import React from 'react';
import { Row, ScreenFrame } from './screenParts';

export function LeadsScreen() {
  return (
    <ScreenFrame title="Leads">
      <dl>
        <Row label="Rohan Mehta" value="Interested" />
        <Row label="Priya Nair" value="Follow up" />
        <Row label="Amit Shah" value="No answer" />
        <Row label="Sana Khan" value="Booked" />
      </dl>
    </ScreenFrame>
  );
}
