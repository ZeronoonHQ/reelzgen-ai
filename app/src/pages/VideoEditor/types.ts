export type BaseItem = {
    id: string;
    from: number;
    durationInFrames: number;
    name?: string;
};

export type VideoItem = BaseItem & {
    type: 'video';
    src: string;
    volume?: number;
};

export type TextItem = BaseItem & {
    type: 'text';
    text: string;
    color: string;
    fontSize?: number;
    fontFamily?: string;
    align?: 'left' | 'center' | 'right';
    position?: { x: number; y: number };
};

export type AudioItem = BaseItem & {
    type: 'audio';
    src: string;
    volume: number;
};

export type ImageItem = BaseItem & {
    type: 'image';
    src: string;
    scale?: number;
    rotation?: number;
    position?: { x: number; y: number };
};

export type SolidItem = BaseItem & {
    type: 'solid';
    color: string;
};

export type Item = VideoItem | TextItem | AudioItem | ImageItem | SolidItem;

export type Track = {
    id: string;
    name: string;
    type: 'video' | 'text' | 'audio' | 'image';
    items: Item[];
};