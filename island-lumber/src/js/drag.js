// Draggable + InertiaPlugin, loaded on idle (the yard track and the merch rail).
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);
export { Draggable, InertiaPlugin };
