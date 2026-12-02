import React from 'react';

/**
 * Keyframes and small utility classes for the landing page only (globals.css is not ours to edit).
 * All motion lives inside prefers-reduced-motion: no-preference, so reduced-motion users get static art.
 */
const CSS = `
.ic-flow{stroke-dasharray:2 8;stroke-linecap:round}
.ic-spring{transition-timing-function:cubic-bezier(.34,1.56,.64,1)}
@media (prefers-reduced-motion:no-preference){
  @keyframes ic-lp-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
  @keyframes ic-lp-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
  @keyframes ic-lp-pulse{0%,100%{transform:scale(1);opacity:.55}50%{transform:scale(1.9);opacity:0}}
  @keyframes ic-lp-flow{to{stroke-dashoffset:-20}}
  @keyframes ic-lp-wave{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(12deg)}}
  @keyframes ic-lp-wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-2.5deg) translateY(-2px)}75%{transform:rotate(2.5deg) translateY(-2px)}}
  @keyframes ic-lp-twinkle{0%,100%{opacity:.25;transform:scale(.7) rotate(0)}50%{opacity:1;transform:scale(1) rotate(20deg)}}
  @keyframes ic-lp-bubble{from{opacity:0;transform:translateY(6px) scale(.96)}to{opacity:1;transform:none}}
  @keyframes ic-lp-bob{0%,100%{translate:0 0}50%{translate:0 -7px}}
  .ic-bob{animation:ic-lp-bob 5s ease-in-out infinite}
  .ic-mascot-float{animation:ic-lp-float 5s ease-in-out infinite}
  .ic-eyes{transform-box:fill-box;transform-origin:center;animation:ic-lp-blink 5.5s infinite}
  .ic-orb-glow{transform-box:fill-box;transform-origin:center;animation:ic-lp-pulse 2.2s ease-out infinite}
  .ic-flow{animation:ic-lp-flow 2.2s linear infinite}
  .ic-mascot-btn:hover .ic-arm-up,.ic-mascot-btn:focus-visible .ic-arm-up{animation:ic-lp-wave .9s ease-in-out 2}
  .ic-chip{transition:transform .3s cubic-bezier(.34,1.56,.64,1),border-color .2s,background-color .2s}
  .ic-chip:hover{animation:ic-lp-wiggle .5s ease-in-out;border-color:rgba(255,106,0,.55)}
  .ic-twinkle{animation:ic-lp-twinkle 3.4s ease-in-out infinite}
  .ic-bubble{animation:ic-lp-bubble .35s cubic-bezier(.22,1,.36,1) both}
}
.ic-arm-up{transform-origin:164px 190px}
@media (prefers-reduced-motion:reduce){
  .ic-hero-scroll,.ic-ind-scroll{height:auto!important}
  .ic-ind-stage{position:static!important}
  .ic-hero-stage{position:static!important;height:auto!important;padding-bottom:4rem}
}
`;

export function LandingStyles() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

export default LandingStyles;
