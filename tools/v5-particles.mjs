#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {searchRegistry} from '../docs/LSS/v5-world-catalogue.js';
const args=process.argv.slice(2);
if(args.includes('--help')) {
  console.log('node tools/v5-particles.mjs [words...]   Filter the v5 holographic particle catalogue by ID, level, observer, name, tag, clock, domain, preparation or discriminator. Returns JSON. No arguments lists all established identities.');
} else {
  const catalogue=JSON.parse(readFileSync(new URL('../docs/v5/holographic-particles.json',import.meta.url)));
  const query=args.join(' '), particles=searchRegistry(catalogue,query);
  console.log(JSON.stringify({law:catalogue.law,campaign:catalogue.campaign,updated:catalogue.updated,query,total:catalogue.particles.length,matches:particles.length,particles},null,2));
}
