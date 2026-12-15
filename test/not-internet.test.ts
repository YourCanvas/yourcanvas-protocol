import assert from "node:assert/strict";
import { test } from "node:test";
import { notInternet } from "../src/not-internet.ts";

test("loopback and the unspecified address are this machine; private, link-local and the rest are elsewhere", () => {
  for (const ip of ["127.0.0.1", "127.255.255.254", "0.0.0.0", "::1", "::", "::ffff:127.0.0.1", "not an address"]) assert.equal(notInternet(ip), "this-machine", ip);
  for (const ip of ["10.0.0.1", "172.16.0.1", "192.168.1.20", "100.64.0.1", "169.254.169.254", "fe80::1", "fd00::1", "ff02::1", "::ffff:192.168.1.1", "64:ff9b::a00:1", "224.0.0.1"]) {
    assert.equal(notInternet(ip), "elsewhere", ip);
  }
  for (const ip of ["93.184.215.14", "8.8.8.8", "172.32.0.1", "2a00:1450:4001:80b::200e", "::ffff:8.8.8.8"]) assert.equal(notInternet(ip), undefined, ip);
});
