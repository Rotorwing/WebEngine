class MeshDataDynamic extends MeshData {
    constructor(name, maxVertexCount, maxIndexCount) {
        super(name);
        this.maxVertexCount = maxVertexCount;
        this.maxIndexCount = maxIndexCount;

        this._positions = new Float32Array(maxVertexCount*3);
        this._normals = new Float32Array(maxVertexCount*3);
        this._uvs = new Float32Array(maxVertexCount*2);
        this._indices = new Uint16Array(maxIndexCount);

        this.usedIndexCount = 0;

        this.indexes = {
            positions: 0,
            normals: 0,
            uvs: 0,
            indices: 0
        };

        this.bounds = null;
    }

    get positions(){
        return this._positions;
    }
    get normals(){
        return this._normals;
    }
    get uvs(){
        return this._uvs;
    }
    get indices(){
        return this._indices;
    }

    set positions(values){
        if(values.length > this._positions.length){
            console.error(`Overflow trying to update dynamic mesh ${this.name} positions. ${values.length} > ${this._positions.length}`)
        }
        this._positions = values;
    }
    set normals(values){
        if(values.length > this._normals.length){
            console.error(`Overflow trying to update dynamic mesh ${this.name} normals. ${values.length} > ${this._normals.length}`)
        }
        this._normals.set(values, 0);
    }
    set uvs(values){
        if(values.length > this._uvs.length){
            console.error(`Overflow trying to update dynamic mesh ${this.name} uvs. ${values.length} > ${this._uvs.length}`)
        }
        this._uvs.set(values, 0);
    }
    set indices(values){
        if(values.length > this._indices.length){
            console.error(`Overflow trying to update dynamic mesh's ${this.name} indices. ${values.length} > ${this._indices.length}`)
        }
        this._indices.set(values, 0);
        this.usedIndexCount = values.length;
    }

    get indexCount() {
        return this.usedIndexCount;
    }
}