import { describe, expect, it } from 'vitest'
import { isLocalHost } from './localEnv'

describe('isLocalHost', () => {
  it('erkennt lokale Hosts (Dev-Server und Vorschau)', () => {
    for (const host of ['localhost', 'LOCALHOST', 'app.localhost', '127.0.0.1', '127.1.2.3', '::1', '[::1]']) {
      expect(isLocalHost(host), host).toBe(true)
    }
  })

  it('behandelt echte Server und LAN-Adressen nicht als lokal', () => {
    for (const host of ['', 'shk-helfer.de', 'localhost.example.com', '192.168.0.10', '10.0.0.1', '1270.0.0.1']) {
      expect(isLocalHost(host), host).toBe(false)
    }
  })
})
