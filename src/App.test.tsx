import { randomFillSync } from 'crypto'
import Utils from './utils/Utils'

beforeAll(() => {
    // Older versions of jsdom do not implement Web Crypto.
    if (!window.crypto?.getRandomValues) {
        Object.defineProperty(window, 'crypto', {
            configurable: true,
            value: { getRandomValues: randomFillSync },
        })
    }
})

it('does not modify string without gen hex', () => {
    const inputStr = `start_____$$cap_gen____random_hex(4)______$$cap_gen____random_hex(23552)____`
    const output = Utils.replaceAllGenRandomForOneClickApp(inputStr)
    expect(output).toBe(inputStr)
})

it('generate one char', () => {
    const inputStr = `start_____$$cap_gen_random_hex(1)______$$cap_gen___random_hex(23552)____`
    const output = Utils.replaceAllGenRandomForOneClickApp(inputStr)
        .replace('start_____', '')
        .replace('______$$cap_gen___random_hex(23552)____', '')
    expect(output.length).toBe(1)
    expect(/^[0-9a-f]+$/i.test(output)).toBe(true)
})

it('generate 16 chars', () => {
    const inputStr = `start_____$$cap_gen_random_hex(16)______$$cap_gen___random_hex(23552)____`
    const output = Utils.replaceAllGenRandomForOneClickApp(inputStr)
        .replace('start_____', '')
        .replace('______$$cap_gen___random_hex(23552)____', '')
    expect(output.length).toBe(16)
    expect(/^[0-9a-f]+$/i.test(output)).toBe(true)
})

it('generate 8 chars - two instances', () => {
    const inputStr = `__$$cap_gen_random_hex(16)___$$cap_gen_random_hex(8)____`
    const output = Utils.replaceAllGenRandomForOneClickApp(inputStr)
    expect(/^__[0-9a-f]{16}___[0-9a-f]{8}____$/i.test(output)).toBe(true)
})

it('generate 256 chars', () => {
    const inputStr = `start_____$$cap_gen_random_hex(256)______$$cap_gen___random_hex(23552)____`
    const output = Utils.replaceAllGenRandomForOneClickApp(inputStr)
        .replace('start_____', '')
        .replace('______$$cap_gen___random_hex(23552)____', '')
    expect(output.length).toBe(256)
    expect(/^[0-9a-f]+$/i.test(output)).toBe(true)
})

it('does not generate more than 256 chars', () => {
    const inputStr = `start_____$$cap_gen_random_hex(257)______$$cap_gen___random_hex(23552)____`
    const output = Utils.replaceAllGenRandomForOneClickApp(inputStr)
        .replace('start_____', '')
        .replace('______$$cap_gen___random_hex(23552)____', '')
    expect(output.length).toBe(0)
})

it('generates zero characters', () => {
    expect(
        Utils.replaceAllGenRandomForOneClickApp('$$cap_gen_random_hex(0)')
    ).toBe('')
})

it('generates exactly 33 lowercase hex characters', () => {
    const output = Utils.replaceAllGenRandomForOneClickApp(
        '$$cap_gen_random_hex(33)'
    )
    expect(output).toMatch(/^[0-9a-f]{33}$/)
})

it('uses Web Crypto and preserves the hexadecimal character set', () => {
    let nextByte = 240
    const randomSpy = jest
        .spyOn(window.crypto, 'getRandomValues')
        .mockImplementation((array) => {
            const bytes = array as Uint8Array
            bytes[0] = nextByte++
            return array
        })

    try {
        expect(
            Utils.replaceAllGenRandomForOneClickApp('$$cap_gen_random_hex(16)')
        ).toBe('0123456789abcdef')
        expect(randomSpy).toHaveBeenCalledTimes(16)
    } finally {
        randomSpy.mockRestore()
    }
})

it('generates each identical placeholder independently', () => {
    let nextByte = 0
    const randomSpy = jest
        .spyOn(window.crypto, 'getRandomValues')
        .mockImplementation((array) => {
            const bytes = array as Uint8Array
            bytes[0] = nextByte++
            return array
        })

    try {
        expect(
            Utils.replaceAllGenRandomForOneClickApp(
                '$$cap_gen_random_hex(3)_$$cap_gen_random_hex(3)'
            )
        ).toBe('012_345')
    } finally {
        randomSpy.mockRestore()
    }
})
