class PortalMaskMesh extends Mesh {
    static dataInstance = null;
    static materialInstance = null;

    constructor(name, engine, width, height, useInstance=true){
        let meshData;
        let material;
        if(useInstance){
            if(!PortalMaskMesh.dataInstance){
                PortalMaskMesh.dataInstance = new PortalMaskMeshData("PortalMaskInstance", width, height, 10);
            }
            if(!PortalMaskMesh.materialInstance){
                PortalMaskMesh.materialInstance = new PortalMaskMaterial('PortalMaskMaterial', engine);//new StandardFlatMaterial(name+'_material', engine);//
            }

            meshData = PortalMaskMesh.dataInstance;
            material = PortalMaskMesh.materialInstance;
        }else{
            meshData = new PortalMaskMeshData(name, width, height, 10);
            material = new PortalMaskMaterial(name+'_material', engine);// new StandardFlatMaterial(name+'_material', engine);//
        }
        super(name, engine, meshData, material);
    }
}
class PortalMaskMeshData extends MeshData {
    constructor(name, width, height, resolution) {
        super(name);
        const positions = new Float32Array(3+resolution*3);
        // const normals   = new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1]);
        // const texcoords = new Float32Array([1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1]);
        const indices = new Uint16Array(resolution*3);

        // Center of fan
        positions[0] = 0;
        positions[1] = 0;
        positions[2] = 0;

        for (let i = 0; i < resolution; i ++) {
            const angle = Math.PI*2/resolution*i;
            positions[3+i*3] = Math.cos(angle) * width/2;
            positions[3+i*3+1] = 0
            positions[3+i*3+2] = Math.sin(angle) * height/2;;
        }

        for (let i = 0; i < resolution; i ++) {
            indices[i*3] = i + 1;
            indices[i*3+1] = (i+1)%resolution + 1;
            indices[i*3+2] = 0;
        }

        this._positions = positions;
        // this._normals = normals;
        // this._uvs = texcoords;
        this._indices = indices;

        this.bounds = new BoundingBox(
            glMatrix.vec3.fromValues(-width/2, 0, -height/2),
            glMatrix.vec3.fromValues(width/2, 0, height/2)
        );
        this.bounds = BoundingSphere.fromBounds(this.bounds); // TODO: Remove once BB is implemented
    }
}