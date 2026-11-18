class Box extends Mesh {
    constructor(name, engine, width, height, depth, material){
        const meshData = new BoxMeshData(name, width, height, depth);
        super(name, engine, meshData, material);
    }
}
class BoxMeshData extends MeshData {
    constructor(name, width, height, depth) {
        super(name);
        const positions = new Float32Array([1, 1, -1, 1, 1, 1, 1, -1, 1, 1, -1, -1, -1, 1, 1, -1, 1, -1, -1, -1, -1, -1, -1, 1, -1, 1, 1, 1, 1, 1, 1, 1, -1, -1, 1, -1, -1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1, 1, 1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, -1, 1, -1, 1, 1, -1, 1, -1, -1, -1, -1, -1]);
        const normals   = new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1]);
        const texcoords = new Float32Array([1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1]);
        const indices   = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 15, 16, 17, 18, 16, 18, 19, 20, 21, 22, 20, 22, 23]);

        for (let i = 0; i < positions.length; i += 3) {
            positions[i] *= width / 2;
            positions[i + 1] *= height / 2;
            positions[i + 2] *= depth / 2;
        }

        this._positions = positions;
        this._normals = normals;
        this._uvs = texcoords;
        this._indices = indices;

        this.bounds = new BoundingBox(
            glMatrix.vec3.fromValues(-width/2, -height/2, -depth/2),
            glMatrix.vec3.fromValues(width/2, height/2, depth/2)
        );
        this.bounds = BoundingSphere.fromBounds(this.bounds); // TODO: Remove once BB is implemented
    }
}