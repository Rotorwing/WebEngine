class AutopackBuffer extends StandardBuffer {
    constructor(name, device, size, Type, usage = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST) {
        super(name, device, size, Type, usage);

        this.packer = new MemoryAutopacker(size);
    }

    allocate(size, name = null) {
        let _size = this._clampSize(size);
        let index = this.packer.allocate(_size);
        if (index === -1) {
            console.warn(`AutopackBuffer: ${this._name} - Not enough space to allocate ${_size} elements. Resizing buffer.`);
            this.resize(this._size * 2);
            
            index = this.allocate(_size); // Try allocating again after resizing
        }

        if(this.debugger) { this.debugger.allocate(name || this._name, index, index + _size); }

        return index;
    }

    deallocate(index, size) {
        let _size = this._clampSize(size);
        this.packer.deallocate(index, _size);

        if(this.debugger) { this.debugger.freeByIndex(index); }
    }

    resize(newSize) {
        super.resize(newSize);

        // expand packer with the new size
        this.packer.expand(newSize);

        if(this.debugger) { this.debugger.resize(newSize); }
    }


}