class Mesh extends TransformNode {
    constructor(name, engine, meshData, material){
        super(name);
        this._meshData = meshData;
        this._material = material;
        this.renderPriority = 0;

        this.uniformIndex = null;

        this._bounds = null;
        this._updateBounds();
    }

    _updateBounds(){
        if(this._meshData && this._meshData.bounds){
            this._bounds = this._meshData.bounds.clone();
            this._bounds.parent = this;
        }
    }
    get bounds(){
        return this._bounds;
    }

    get meshData(){
        return this._meshData;
    }
    get material(){
        return this._material;
    }
    set meshData(value){
        this._meshData = value;
        this._updateBounds();
    }
    set material(value){
        this._material = value;
    }

    get uniformLength(){
        return this.getUniformBuffer().length
    }

    getUniformBuffer(){
        const world = this.getWorldMatrix();
        const worldNormal = glMatrix.mat4.create();
        glMatrix.mat4.invert(worldNormal, world);
        glMatrix.mat4.transpose(worldNormal, worldNormal);
        return [...this.getWorldMatrix(),
                ...worldNormal.subarray(0, 12),
                this.material ? this.material.uniformIndex/4:0, 0,0,0]
    }

    clone(name, keepParent){
        const mesh = new Mesh(name, this._engine, this._meshData, this._material);
        // mesh._bounds = this._bounds.clone();
        if(keepParent){
            mesh.parent = this.parent;
        }else{
            mesh.parent = null;
        }
        mesh._bounds.parent = mesh;
        return mesh;
    }
}