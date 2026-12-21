// main.js — entry point for The Clockmaker's Study.
// Wires a fresh state into the renderer. Nothing else lives here.

import { newState } from './state.js';
import { initGame } from './render.js';

const state = newState();
initGame(state);
