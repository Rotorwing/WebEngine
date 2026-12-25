class BindGroupResources {
    constructor(){
        this.entries = []
    }

    addResource(binding, resource){
        if(this.getEntry(binding)){
            throw Error("Binding "+binding+" already used");
        }
        this.entries.push({
            binding: binding,
            resource: resource
        })
    }
    getEntry(binding){
        for(let entry of this.entries){
            if(entry.binding === binding){
                return entry;
            }
        }
    }
    setResource(binding, resource){
        const entry = this.getEntry(binding);
        if(entry){
            entry.resource = resource;
        }else{
            console.warn("No resource found for binding", binding);
        }
    }

    addTextureView(binding, view){
        this.addResource(binding, view);
    }

    addTextureSampler(binding, sampler){
        this.addResource(binding, sampler);
    }

    addBuffer(binding, buffer){
        this.addResource(binding, { buffer });
    }
    addUniform(binding, uniform){
        this.addBuffer(binding, uniform.buffer ?? uniform);
    }

    setTextureView(binding, view){
        this.setResource(binding, view);
    }

    setTextureSampler(binding, sampler){
        this.setResource(binding, sampler);
    }

    setBuffer(binding, buffer){
        this.setResource(binding, { buffer });
    }
    setUniform(binding, uniform){
        this.setBuffer(binding, uniform.buffer ?? uniform);
    }

    getEntries(){
        return this.entries;
    }
}