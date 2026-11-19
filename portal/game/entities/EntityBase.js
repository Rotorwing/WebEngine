class EntityBase {

    static instance;
    static fileName;
    static rootName;

    constructor(mesh) {
        this.mesh = mesh;
    }
    static load(engine) {
        if(!this.instance){
            GLBLoader.loadZLibAsync(window.assets['buttonMesh'], engine).then((nodes) => {
                for(let node of nodes){
                    if(node.name === this.rootName){
                        this.instance = new EntityBase(mesh);
                        break;
                    }
                }
                this.onload();
                console.log(this.rootName, "loaded successfully from", this.fileName);
            });
        }
        return this.instance;
    }

    static spawnInstance(scene, position, rotation, scale){
        if(!this.instance){
            console.warn("Instance not loaded yet for", this.rootName);
            return null;
        }
        const newInstance = this.instance.clone(this.rootName + "_instance_" + Date.now(), false);
        
        position && (newInstance.position = position);
        rotation && (newInstance.rotation = rotation);
        scale && (newInstance.scale = scale);
        return new this(newInstance);

        this.setupInstance(newInstance);

        return new this(newInstance);
    }
}