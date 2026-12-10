import React from 'react';
import { Row, ScreenFrame } from './screenParts';

export function FollowUpScreen() {
  return (
    <ScreenFrame title="Appointments">
      <dl>
        <Row label="Sat 10:00, Rohan Mehta" value="Counselling visit" />
        <Row label="Mon 11:30, Priya Nair" value="Site visit" />
        <Row label="Tue 16:00, Sana Khan" value="Callback" />
      </dl>
    </ScreenFrame>
  );
}
