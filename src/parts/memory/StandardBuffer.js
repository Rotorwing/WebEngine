class StandardBuffer {
    MAX_SIZE = 1024 * 1024 * 1024; // 1GB
    constructor(name, device, size, Type, usage = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST) {
        this._name = name;
        this._device = device;
        this._size = size;
        this._type = Type;
        this._usage = usage;

        this.BYTES_PER_ELEMENT = this._type.BYTES_PER_ELEMENT;

        this._elementSize = 1; // assume vec4f packing

        this._createBuffer();

        this.debugger = null;
    }

    _createBuffer(){
        this._buffer = this._device.createBuffer({
            label: `Buffer: ${this._name}`,
            size: this._size * this.BYTES_PER_ELEMENT,
            usage: this._usage,
            mappedAtCreation: false,
        });
    }

    get buffer() {
        return this._buffer;
    }

    get size() {
        return this._size;
    }

    get type() {
        return this._type;
    }

    get elementSize() {
        return this._elementSize;
    }

    set elementSize(size) {
        this._elementSize = size;
    }

    write(data, index = 0) {
        // const arrayBuffer = new ArrayBuffer(data.byteLength);
        let typedArray;
        // if(data instanceof Object.getPrototypeOf(Int8Array)){
        if(data instanceof this._type){
            typedArray = data;
        }
        typedArray = new this._type(data);
        // typedArray.set(data);

        this._device.queue.writeBuffer(this._buffer, index*this.BYTES_PER_ELEMENT, typedArray);
    }

    _clampSize(size) {
        let rem = size % this._elementSize;
        let extra = rem > 0 ? this._elementSize - rem : 0;
        return size + extra;
    }

    resize(newSize) {
        if(newSize < this._size){
            console.error(`AutopackBuffer: ${this._name} - New size ${newSize} is smaller than current size ${this._size}.  Buffer shrinking not supported.`);
            return -1;
        }
        if(newSize > this.MAX_SIZE){
            console.error(`AutopackBuffer: ${this._name} - New size ${newSize} exceeds maximum size ${this.MAX_SIZE}.`);
            return -1;
        }

        let oldSize = this._size;
        let oldBuffer = this._buffer;
        this._size = newSize;
        this._createBuffer();

        // Copy data from the old buffer to the new buffer
        const commandEncoder = this._device.createCommandEncoder();
        commandEncoder.copyBufferToBuffer(oldBuffer, 0, this._buffer, 0, oldSize * this.BYTES_PER_ELEMENT);
        this._device.queue.submit([commandEncoder.finish()]);

        // Update the reference to the new buffer and its size
        oldBuffer.destroy();
    }

}