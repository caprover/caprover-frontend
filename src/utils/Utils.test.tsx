import { renderToStaticMarkup } from 'react-dom/server'
import Utils from './Utils'

function render(input: string) {
    return renderToStaticMarkup(<>{Utils.formatAnsiColors(input)}</>)
}

describe('Utils.formatAnsiColors', () => {
    it('keeps plain text as a single unstyled span', () => {
        expect(render('hello\nworld')).toBe('<span>hello\nworld</span>')
    })

    it('renders foreground colors and bold until reset', () => {
        expect(render('a\u001b[1;31mred\u001b[0mb')).toBe(
            '<span>a</span>' +
                '<span style="color:var(--ansi-31);font-weight:bold">red</span>' +
                '<span>b</span>'
        )
    })

    it('keeps parsing the codes that follow a 256-color parameter', () => {
        expect(render('\u001b[48;5;235;31mred\u001b[38;2;1;2;3;0mplain')).toBe(
            '<span style="color:var(--ansi-31)">red</span><span>plain</span>'
        )
    })

    it('skips underline color parameters as one group', () => {
        expect(
            render('\u001b[48;5;235;58;5;31mtext\u001b[58;2;1;2;3;1;32mx')
        ).toBe(
            '<span>text</span>' +
                '<span style="color:var(--ansi-32);font-weight:bold">x</span>'
        )
    })

    it('clears the foreground on an unsupported foreground color', () => {
        expect(
            render(
                '\u001b[1;31mred\u001b[38;5;235ma\u001b[31mb\u001b[38;2;1;2;3mc\u001b[31;48;5;235md'
            )
        ).toBe(
            '<span style="color:var(--ansi-31);font-weight:bold">red</span>' +
                '<span style="font-weight:bold">a</span>' +
                '<span style="color:var(--ansi-31);font-weight:bold">b</span>' +
                '<span style="font-weight:bold">c</span>' +
                '<span style="color:var(--ansi-31);font-weight:bold">d</span>'
        )
    })

    it('drops unsupported and non-color escape sequences', () => {
        expect(render('\u001b[38;5;196mx\u001b[2Ky\u001b[m')).toBe(
            '<span>xy</span>'
        )
    })
})
