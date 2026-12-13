// ============================================================
// FAMILY ROBOT - BODY PROGRAM  (Bluetooth, release 2, extra power for a body)
// Flash this to the micro:bit in the buggy. The phone drives it.
//
// Before you flash:
//   Extensions: add "robobit" AND "bluetooth"
//   Project Settings > turn ON "No Pairing Required"
//
// What's new in release 2:
//   - soft acceleration and braking instead of lurching
//   - gentle curves while moving, not just spins on the spot
//   - the phone can change speed on the fly
//   - a quick sonar ping that never stalls the motors
//
// Commands from the phone, one per line:
//   F B         forward / back
//   L R P       spin left / spin right / party spin
//   Q E         curve left / curve right while moving forward
//   S           stop
//   V<number>   set cruising speed, e.g. V40
//   T<number>   set spin-on-the-spot speed, e.g. T85
//   K           keep-alive, does nothing else
//   0 to 7      lights: off red green blue yellow purple white rainbow
// ============================================================

robobit.select_model(RBModel.Mk3)

// ---- tweakables -------------------------------------------
let SPEED = 100         // cruising speed 0-100. The phone changes this with V.
let TURN = 85           // spin-on-the-spot speed. The phone changes this with T.
let RAMP = 9            // speed change per tick (every 30ms). Higher = snappier.
let MIN = 35            // below this the motors just hum, so we skip past it
let CURVE = 45          // inner wheel speed on a curve, as % of the outer wheel
let STOP_AT = 15        // cm. Won't drive forward into anything closer.
// Drifts RIGHT when it should go straight? Raise PULL_LEFT (try 5, then 10).
// Drifts LEFT? Raise PULL_RIGHT instead. Leave the other one at 0.
let PULL_LEFT = 5
let PULL_RIGHT = 0
// -----------------------------------------------------------

if (PULL_LEFT > 0) {
    robobit.RBBias(RBRobotDirection.Left, PULL_LEFT)
} else if (PULL_RIGHT > 0) {
    robobit.RBBias(RBRobotDirection.Right, PULL_RIGHT)
}

let COLOURS = [0x000000, 0xFF0000, 0x00FF00, 0x0000FF, 0xFFCC00, 0xAA00FF, 0xFFFFFF]

let cmd = "S"
let lastHeard = 0
let curL = 0
let curR = 0
let blocked = false
let stopped = true
let tick = 0
let shown = ""
let party = false
let partyStep = 0

// ---- motors ------------------------------------------------

function targetLeft(): number {
    if (cmd == "F") return SPEED
    if (cmd == "B") return 0 - SPEED
    if (cmd == "L") return 0 - TURN
    if (cmd == "R") return TURN
    if (cmd == "P") return 85
    if (cmd == "Q") return Math.round(SPEED * CURVE / 100)
    if (cmd == "E") return SPEED
    return 0
}

function targetRight(): number {
    if (cmd == "F") return SPEED
    if (cmd == "B") return 0 - SPEED
    if (cmd == "L") return TURN
    if (cmd == "R") return 0 - TURN
    if (cmd == "P") return -85
    if (cmd == "Q") return SPEED
    if (cmd == "E") return Math.round(SPEED * CURVE / 100)
    return 0
}

// One step of the ramp: move the current speed toward the target.
function toward(cur: number, tgt: number): number {
    if (tgt == 0 && Math.abs(cur) <= MIN) return 0
    let next = cur
    if (cur < tgt) {
        next = Math.min(cur + RAMP, tgt)
    } else if (cur > tgt) {
        next = Math.max(cur - RAMP, tgt)
    }
    // jump straight through the dead zone where the motors only hum
    if (tgt > 0 && next > 0 && next < MIN) next = MIN
    if (tgt < 0 && next < 0 && next > 0 - MIN) next = 0 - MIN
    return next
}

function apply(m: RBMotor, v: number) {
    if (v >= 0) {
        robobit.move(m, RBDirection.Forward, v)
    } else {
        robobit.move(m, RBDirection.Reverse, 0 - v)
    }
}

// A single quick ping. The extension's own sonar can wait up to a third of
// a second when nothing is in range, which made the driving stutter. This
// only listens for echoes within 60cm, so it costs a few milliseconds.
function quickSonar(): number {
    let pin = DigitalPin.P15
    pins.setPull(pin, PinPullMode.PullNone)
    pins.digitalWritePin(pin, 0)
    control.waitMicros(2)
    pins.digitalWritePin(pin, 1)
    control.waitMicros(10)
    pins.digitalWritePin(pin, 0)
    let d = pins.pulseIn(pin, PulseValue.High, 60 * 58)
    return Math.round(d / 58)
}

function show(what: string) {
    if (what == shown) return
    shown = what
    if (what == "F" || what == "Q" || what == "E") {
        basic.showArrow(ArrowNames.North)
    } else if (what == "B") {
        basic.showArrow(ArrowNames.South)
    } else if (what == "L") {
        basic.showArrow(ArrowNames.West)
    } else if (what == "R") {
        basic.showArrow(ArrowNames.East)
    } else if (what == "P") {
        basic.showIcon(IconNames.Happy)
    } else if (what == "!") {
        basic.showIcon(IconNames.Sad)
    } else {
        basic.showIcon(IconNames.Asleep)
    }
}

// ---- Bluetooth --------------------------------------------

bluetooth.onBluetoothConnected(function () {
    shown = "S"
    basic.showIcon(IconNames.Yes)
})

bluetooth.onBluetoothDisconnected(function () {
    cmd = "S"
    party = false
    curL = 0
    curR = 0
    robobit.stop(RBStopMode.Coast)
    stopped = true
    shown = ""
    basic.showIcon(IconNames.No)
})

bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    let msg = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    if (msg.length == 0) return
    lastHeard = input.runningTime()
    let c = msg.charAt(0)

    if (c == "V") {
        let v = parseInt(msg.substr(1))
        if (v >= 15 && v <= 100) SPEED = v
    } else if (c == "T") {
        let t = parseInt(msg.substr(1))
        if (t >= 15 && t <= 100) TURN = t
    } else if (msg.length == 1 && "01234567".indexOf(c) >= 0) {
        let n = parseInt(c)
        if (n == 7) {
            party = true
        } else {
            party = false
            robobit.setLedColor(COLOURS[n])
        }
    } else if ("FBLRPSQE".indexOf(c) >= 0) {
        cmd = c
    }
    // "K" and anything unknown just count as "still here"
})

// ---- the driving loop, every 30ms ---------------------------

basic.forever(function () {
    tick += 1

    // Lost the phone? Stop. It drives itself under this program,
    // so a dropped connection must never leave it running.
    if (cmd != "S" && input.runningTime() - lastHeard > 1500) {
        cmd = "S"
    }

    let tl = targetLeft()
    let tr = targetRight()
    let goingForward = tl > 0 && tr > 0

    if (goingForward) {
        if (tick % 4 == 0) {
            let d = quickSonar()
            blocked = d > 0 && d < STOP_AT
        }
    } else {
        blocked = false
    }

    if (blocked) {
        if (curL != 0 || curR != 0) {
            robobit.stop(RBStopMode.Brake)   // emergency: no gentle ramp here
            curL = 0
            curR = 0
            stopped = true
        }
        show("!")
    } else {
        curL = toward(curL, tl)
        curR = toward(curR, tr)
        if (curL == 0 && curR == 0) {
            if (!stopped) {
                robobit.stop(RBStopMode.Coast)
                stopped = true
            }
        } else {
            apply(RBMotor.Left, curL)
            apply(RBMotor.Right, curR)
            stopped = false
        }
        show(cmd)
    }

    basic.pause(30)
})

// ---- party lights, on their own so they never slow the wheels ----

basic.forever(function () {
    if (party) {
        partyStep = (partyStep + 1) % 6
        robobit.setLedColor(COLOURS[partyStep + 1])
        basic.pause(160)
    } else {
        basic.pause(100)
    }
})

bluetooth.startUartService()
basic.showIcon(IconNames.Asleep)
