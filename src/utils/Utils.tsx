import moment from 'moment'
import React, { ReactElement } from 'react'

// eslint-disable-next-line import/no-anonymous-default-export
export default {
    copyObject<T>(obj: T): T {
        return JSON.parse(JSON.stringify(obj)) as T
    },

    generateUuidV4() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
            /[xy]/g,
            function (c) {
                let r = (Math.random() * 16) | 0,
                    v = c === 'x' ? r : (r & 0x3) | 0x8
                return v.toString(16)
            }
        )
    },

    deleteAllCookies() {
        let cookies = document.cookie.split(';')

        for (let i = 0; i < cookies.length; i++) {
            let cookie = cookies[i]
            let eqPos = cookie.indexOf('=')
            let name = eqPos > -1 ? cookie.substr(0, eqPos) : cookie
            document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT'
        }
    },

    getAnsiColorRegex() {
        const pattern = [
            '[\\u001B\\u009B][[\\]()#;?]*(?:(?:(?:[a-zA-Z\\d]*(?:;[a-zA-Z\\d]*)*)?\\u0007)',
            '(?:(?:\\d{1,4}(?:;\\d{0,4})*)?[\\dA-PR-TZcf-ntqry=><~]))',
        ].join('|')

        return new RegExp(pattern, 'g')
    },

    formatAnsiColors(inputString: string) {
        // Renders SGR foreground colors and bold; other escape sequences are dropped.
        // Colors come from the --ansi-* variables of .logs-output (style.css)
        const ansiRegex = this.getAnsiColorRegex()
        const parts: { text: string; color: number; bold: boolean }[] = []
        let color = 0
        let bold = false
        let lastIndex = 0

        const addText = (text: string) => {
            const last = parts[parts.length - 1]
            if (!text) return
            if (last && last.color === color && last.bold === bold)
                last.text += text
            else parts.push({ text, color, bold })
        }

        let match
        while ((match = ansiRegex.exec(inputString)) !== null) {
            addText(inputString.substring(lastIndex, match.index))
            lastIndex = ansiRegex.lastIndex

            const sequence = match[0]
            if (!sequence.startsWith('\u001B[') || !sequence.endsWith('m'))
                continue

            const codes = sequence.slice(2, -1).split(';').map(Number)
            for (let i = 0; i < codes.length; i++) {
                const code = codes[i]
                if (code === 38 || code === 48 || code === 58) {
                    // 256/RGB colors are not supported: skip their parameters
                    if (code === 38) color = 0
                    i += codes[i + 1] === 5 ? 2 : 4
                } else if (code === 0) {
                    color = 0
                    bold = false
                } else if (code === 1) bold = true
                else if (code === 22) bold = false
                else if (code === 39) color = 0
                else if (
                    (code >= 30 && code <= 37) ||
                    (code >= 90 && code <= 97)
                )
                    color = code
            }
        }
        addText(inputString.substring(lastIndex))

        return parts.map((part, index) => (
            <span
                key={index}
                style={{
                    color: part.color ? `var(--ansi-${part.color})` : undefined,
                    fontWeight: part.bold ? 'bold' : undefined,
                }}
            >
                {part.text}
            </span>
        ))
    },

    isMobile() {
        return window.innerWidth < 768
    },

    isSafari() {
        let isSafari = false

        try {
            isSafari =
                /^((?!chrome|android).)*safari/i.test(navigator.userAgent) || //
                // eslint-disable-next-line
                !!navigator.userAgent.match(/Version\/[\d\.]+.*Safari/)
        } catch (error) {
            // Don't let the error ruin everything!
            console.log(error)
        }

        return isSafari
    },

    getDelayedPromise(time: number) {
        if (!time) return Promise.resolve()

        return new Promise<void>((res, rej) => {
            setTimeout(() => {
                res()
            }, time)
        })
    },

    hashCode(str: string) {
        let hash = 0,
            i,
            chr
        if (str.length === 0) return hash
        for (i = 0; i < str.length; i++) {
            chr = str.charCodeAt(i)
            hash = (hash << 5) - hash + chr
            hash |= 0 // Convert to 32bit integer
        }
        return hash
    },

    createRandomStringHex(length: number) {
        let result = ''
        const characters = '0123456789abcdef'
        const charactersLength = characters.length
        const randomByte = new Uint8Array(1)
        for (let i = 0; i < length; i++) {
            window.crypto.getRandomValues(randomByte)
            result += characters.charAt(randomByte[0] % charactersLength)
        }
        return result
    },

    replaceAllGenRandomForOneClickApp(inputString: string) {
        let matches

        while (
            (matches = /\$\$cap_gen_random_hex\((\d+)\)/g.exec(inputString)) &&
            matches.length === 2
        ) {
            const hexLength = Number(matches[1])
            if (hexLength > 256) {
                // capping out the maximum length to avoid unintentional problems
                inputString = inputString.replace(matches[0], '')
            } else {
                inputString = inputString.replace(
                    matches[0],
                    `${this.createRandomStringHex(hexLength)}`
                )
            }
        }

        return inputString
    },

    convertHexStringToUtf8(raw: string) {
        return !raw
            ? ''
            : decodeURIComponent(
                  raw
                      .substring(8, raw.length)
                      .replace(/\s+/g, '')
                      .replace(/[0-9a-f]{2}/g, '%$&')
              )
    },

    formatText(
        inputString: string,
        delimiters: string[],
        replacements: ReactElement[]
    ) {
        // This regular expression splits the string by %s1 or %s2 and keeps the delimiters
        const delimiterRegex = new RegExp(`(${delimiters.join('|')})`, 'g')
        const parts = inputString.split(delimiterRegex)
        // const parts = inputString.split(/(%s1|%s2)/)

        const retArray = parts.map((part, index) => {
            let indexFound = delimiters.indexOf(part)

            if (indexFound === -1) return <span key={index}>{part}</span>

            return React.cloneElement(replacements[indexFound], { key: index })
        })

        return <span>{retArray}</span>
    },

    mergeObjects(object1: any, object2: any) {
        const newObject = object1 || {}
        object2 = object2 || {}

        Object.keys(object2).forEach((k) => {
            if (
                !newObject[k] ||
                Array.isArray(newObject[k]) ||
                Array.isArray(object2[k])
            ) {
                newObject[k] = object2[k]
            } else {
                if (
                    typeof object2[k] === 'object' &&
                    typeof newObject[k] === 'object'
                ) {
                    newObject[k] = this.mergeObjects(newObject[k], object2[k])
                } else {
                    newObject[k] = object2[k]
                }
            }
        })

        return newObject
    },

    getLocalizedDateTime(timestamp: string) {
        const formattedDate = new Date(timestamp).toLocaleString('default', {
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
        return formattedDate
    },

    getRelativeDateTime(timestamp: string) {
        return moment(new Date(timestamp)).fromNow()
    },
}
