import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import * as actions from '../actions';
import { Gif } from '../util/loadGif';
import { GifCanvas } from './canvas';
import { Controls } from './controls';

interface State {
    readonly isDragging?: boolean;
}

interface GifPlayerProps {
    gif: Gif;
    playing: boolean;
    frame: number;
    dispatch: (action: actions.Actions) => void;
}

function hasModifier(event: KeyboardEvent): boolean {
    return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

function isEditableElement(element: Element | null): boolean {
    if (!element) {
        return false;
    }

    if (element instanceof HTMLElement && element.isContentEditable) {
        return true;
    }

    if (/^(TEXTAREA|SELECT)$/.test(element.tagName)) {
        return true;
    }

    return element instanceof HTMLInputElement && element.type !== 'range';
}

function isSpace(event: KeyboardEvent): boolean {
    return event.key === ' ' || event.key === 'Space' || event.key === 'Spacebar' || event.code === 'Space' || event.keyCode === 32;
}

function isRight(event: KeyboardEvent): boolean {
    return event.key === 'ArrowRight' || event.key === 'Right' || event.code === 'ArrowRight' || event.keyCode === 39;
}

function isLeft(event: KeyboardEvent): boolean {
    return event.key === 'ArrowLeft' || event.key === 'Left' || event.code === 'ArrowLeft' || event.keyCode === 37;
}

function consume(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
}

export function GifPlayer(props: GifPlayerProps) {
    const [state, setState] = useState<State>({});

    const stateRef = useRef<State & GifPlayerProps>();
    stateRef.current = { ...state, ...props };

    useEffect(() => {
        setTimeout(function renderLoop() {
            let nextTimeout = 100;
            if (stateRef.current?.playing && !stateRef.current.isDragging) {
                const nextFrame = (stateRef.current?.frame + 1) % props.gif.frames.length;
                const frame = props.gif.frames[nextFrame];
                nextTimeout = frame?.info.delay ? frame.info.delay * 10 : 30;
                props.dispatch(new actions.SetFrame(nextFrame));
            }
            setTimeout(renderLoop, nextTimeout);
        }, 0);
    }, [props.gif]);

    useEffect(() => {
        const listener = (e: KeyboardEvent): void => {
            if (e.defaultPrevented || hasModifier(e) || isEditableElement(document.activeElement)) {
                return;
            }

            if (isSpace(e)) {
                consume(e);
                props.dispatch(new actions.TogglePlay(!(stateRef.current?.playing ?? false)));
            } else if (isRight(e)) {
                consume(e);
                props.dispatch(new actions.SetFrame((stateRef.current?.frame ?? 0) + 1));
            } else if (isLeft(e)) {
                consume(e);
                props.dispatch(new actions.SetFrame((stateRef.current?.frame ?? 0) - 1));
            }
        };

        const keyupListener = (e: KeyboardEvent): void => {
            if (isSpace(e) && !hasModifier(e) && !isEditableElement(document.activeElement)) {
                consume(e);
            }
        };

        document.addEventListener('keydown', listener, true);
        document.addEventListener('keyup', keyupListener, true);

        return () => {
            document.removeEventListener('keydown', listener, true);
            document.removeEventListener('keyup', keyupListener, true);
        };
    }, []);

    useEffect(() => {
        const listener = (e: MessageEvent): void => {
            switch (e.data.type) {
                case 'togglePlaying':
                    {
                        if (document.activeElement?.tagName === 'BUTTON' && document.activeElement.className === 'playButton') {
                            // We likely triggered this by pressing space on a button already.
                            // No need to do anything.
                            return;
                        }

                        return props.dispatch(new actions.TogglePlay(!props.playing));
                    }
                case 'nextFrame':
                    {
                        return props.dispatch(new actions.SetFrame((stateRef.current?.frame ?? 0) + 1));
                    }
                case 'previousFrame':
                    {
                        return props.dispatch(new actions.SetFrame((stateRef.current?.frame ?? 0) - 1));
                    }
            }
        };

        window.addEventListener('message', listener);

        return () => {
            window.removeEventListener('message', listener);
        };
    }, [props]);

    return (
        <main style={{
            display: 'grid',
            gridTemplateRows: '1fr auto',
        }}>
            <div style={{
                display: 'flex',
                flex: 1,
                overflow: 'scroll',
                overflowY: 'scroll',
            }}>
                <GifCanvas
                    gif={props.gif}
                    frame={props.frame}
                    style={{
                        display: 'block',
                        alignSelf: 'center',
                        margin: 'auto',
                        maxWidth: '100%',
                        maxHeight: '100%',
                    }} />
            </div>

            <Controls
                gif={props.gif}
                frame={props.frame}
                playing={props.playing}
                updateFrame={frame => props.dispatch(new actions.SetFrame(frame))}
                updatePlaying={playing => props.dispatch(new actions.TogglePlay(playing))}
                updateIsDragging={isDragging => setState({ ...state, isDragging })} />
        </main >
    );
}
