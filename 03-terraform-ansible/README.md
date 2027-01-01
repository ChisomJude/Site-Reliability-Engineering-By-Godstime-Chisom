# 03 - Terraform and Ansible Lab: Build a Server, Then Configure It

In this lab you go from **nothing** to a **live website running in Docker on a cloud server**, without clicking around a cloud console:

1. **Terraform** creates the server (AWS EC2 **or** Azure VM), its firewall and its network.
2. **Ansible** logs in to that server, installs Docker and starts a small web app.
3. You break things on purpose and watch the tools put them back.

> Read the concept note first: [01 -Concept/03 - Terraform-Ansible.md](../01%20-Concept/03%20-%20Terraform-Ansible.md)

**Level:** Beginner
**Time:** 60 to 90 minutes on your own
**Cost:** Free tier on AWS (`t3.micro`) or Azure (`Standard_B1s`, new accounts). **Always run `terraform destroy` when you finish**, or the server keeps running and can cost money.

---

## What You Will Build

```
 Your laptop                                   Cloud (AWS or Azure)
 ┌──────────────────┐   terraform apply      ┌──────────────────────────────┐
 │ terraform/aws or │ ─────────────────────> │ Firewall: SSH (you), HTTP    │
 │ terraform/azure  │                        │ Ubuntu 24.04 server          │
 └──────────────────┘                        │   └─ Docker                  │
          │ writes ansible/inventory.ini     │        └─ nginx container    │
          v                                  │             (ShopSneakers)   │
 ┌──────────────────┐   ansible-playbook     │                              │
 │ ansible/         │ ─────── SSH ─────────> │                              │
 └──────────────────┘                        └──────────────────────────────┘
                                                      ^
                                   Browser ── http ───┘
```

## Folder Layout

```
03-terraform-ansible/
├── README.md                     <- you are here
├── terraform/
│   ├── inventory.tftpl           <- template for the Ansible inventory Terraform writes
│   ├── aws/                      <- pick ONE: AWS version
│   │   ├── versions.tf           <- Terraform and provider versions
│   │   ├── variables.tf          <- inputs you can change
│   │   ├── main.tf               <- the server, firewall and SSH key
│   │   ├── outputs.tf            <- IP address, SSH command, website URL
│   │   └── terraform.tfvars.example
│   └── azure/                    <- or ONE: Azure version (same files)
└── ansible/
    ├── ansible.cfg               <- Ansible settings
    ├── playbook.yml              <- the steps: install Docker, deploy the app
    ├── group_vars/all.yml        <- variables (app name, message, image)
    ├── templates/                <- files Ansible fills in and copies to the server
    └── inventory.example.ini     <- only if you built the server by hand
```

---

## Step 0: Install the Tools

You need **Terraform**, **Ansible**, your **cloud CLI** and an **SSH key**.

> **Windows users:** Ansible does not run on Windows directly. Install [WSL](https://learn.microsoft.com/windows/wsl/install) (`wsl --install` in PowerShell as admin), open the **Ubuntu** app, and follow the **Linux** steps for everything in this lab.

### Terraform

**macOS**
```bash
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
```

**Linux / WSL (Ubuntu)**
```bash
wget -O - https://apt.releases.hashicorp.com/gpg | sudo gpg --dearmor -o /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] https://apt.releases.hashicorp.com $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install -y terraform
```

Check: `terraform -version`

### Ansible

**macOS**
```bash
brew install ansible
```

**Linux / WSL**
```bash
sudo apt update && sudo apt install -y pipx
pipx ensurepath        # then close and reopen your terminal
pipx install --include-deps ansible
```

Then install the Docker collection (Ansible modules for Docker):
```bash
ansible-galaxy collection install community.docker
```

Check: `ansible --version`

### Cloud CLI (pick the cloud you will use)

**AWS**
1. Install the AWS CLI: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
2. In the AWS console, create an IAM user for the lab with the `AmazonEC2FullAccess` policy, then create an **access key** for it.
3. Run `aws configure` and paste the access key, secret key and your region (for example `eu-west-2`).
4. Check: `aws sts get-caller-identity`

**Azure**
1. Install the Azure CLI: https://learn.microsoft.com/cli/azure/install-azure-cli
2. Log in: `az login`
3. Tell Terraform which subscription to use:
   ```bash
   export ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)
   ```
   Run this again in every new terminal.

### SSH key

Create a key just for this lab:

```bash
ssh-keygen -t rsa -b 4096 -f ~/.ssh/sre-lab -C "sre-lab" -N ""
```

This makes two files: `~/.ssh/sre-lab` (private, never share it) and `~/.ssh/sre-lab.pub` (public, Terraform uploads this to the server).

---

## Step 1: Build the Server with Terraform

Go into the folder for your cloud:

```bash
cd 03-terraform-ansible/terraform/aws      # or: terraform/azure
```

**Optional:** copy the example variables and change the region:

```bash
cp terraform.tfvars.example terraform.tfvars
```

Now run the four Terraform commands you will use for the rest of your career:

```bash
terraform init      # download the providers (AWS/Azure plugins)
terraform fmt       # tidy the code formatting
terraform plan      # preview: what will be created, changed or destroyed?
terraform apply     # do it (type "yes" to confirm)
```

**Read the plan before you type `yes`.** You should see something like:

```
Plan: 4 to add, 0 to change, 0 to destroy.      # AWS (Azure shows about 9)
```

When apply finishes, Terraform prints the **outputs**:

```
public_ip   = "18.130.xx.xx"
ssh_command = "ssh -i ~/.ssh/sre-lab ubuntu@18.130.xx.xx"
website_url = "http://18.130.xx.xx"
```

Terraform also wrote `ansible/inventory.ini` for you. Have a look:

```bash
cat ../../ansible/inventory.ini
```

Try logging in (wait about 30 seconds after apply for the server to boot):

```bash
terraform output -raw ssh_command     # copy, paste and run what it prints
exit                                   # come back to your laptop
```

Open the `website_url` now. **It won't load.** The server exists, but nothing is installed on it. That's Ansible's job.

---

## Step 2: Configure the Server with Ansible

```bash
cd ../../ansible
```

**Test the connection** (the "ping" module logs in over SSH and checks Python):

```bash
ansible web -m ping
```

Expected:
```
18.130.xx.xx | SUCCESS => {
    "changed": false,
    "ping": "pong"
}
```

**Preview** what the playbook would change, without changing anything:

```bash
ansible-playbook playbook.yml --check
```

(Some later tasks may report errors in check mode because Docker isn't installed yet. That's expected.)

**Run it for real:**

```bash
ansible-playbook playbook.yml
```

It takes 2 to 4 minutes. At the end you see a summary:

```
PLAY RECAP
18.130.xx.xx : ok=13  changed=8  unreachable=0  failed=0  skipped=0
```

Open the `website_url` from Step 1. You should see the **ShopSneakers** page showing the server's hostname and OS.

---

## Step 3: Practice (This Is Where You Learn)

Do these in order. Each one teaches a core idea.

### Exercise 1: Idempotency (run it again)

```bash
ansible-playbook playbook.yml
```

Look at the recap. It should say **`changed=0`**. Ansible checked every step, saw the server already matches, and changed nothing. That's **idempotency**: running the same thing twice gives the same result.

Do the same with Terraform:
```bash
cd ../terraform/aws && terraform plan
```
Expected: `No changes. Your infrastructure matches the configuration.`

### Exercise 2: Change the configuration

Edit `ansible/group_vars/all.yml`:

```yaml
app_message: "Hello from YOUR NAME. I built this with code."
```

Run the playbook again. Only **one** task changes (the web page). Refresh the browser.

### Exercise 3: Drift (someone changes the server by hand)

Log in to the server and stop the app, like someone "fixing" things by hand at 2am:

```bash
ssh -i ~/.ssh/sre-lab ubuntu@YOUR_IP      # Azure: azureuser@YOUR_IP
sudo docker stop shopsneakers-web
exit
```

The website is now down. Run the playbook again. Ansible notices the container isn't running and starts it. **Your code is the source of truth, not the server.**

### Exercise 4: Change infrastructure with Terraform

In `terraform/aws/main.tf`, add a tag to the server:

```hcl
  tags = {
    Name  = "${var.project_name}-web"
    Owner = "your-name"
  }
```

(Azure: add `Owner = "your-name"` inside `locals.tags` in `main.tf`.)

Run `terraform plan`. Notice the symbol `~`, which means **update in place**. Apply it.

Now try something that forces a **replacement**: change the operating system image to Ubuntu 22.04.

- **AWS:** in the `aws_ami` data source, change the filter value to `ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*`
- **Azure:** in `source_image_reference`, set `offer = "0001-com-ubuntu-server-jammy"` and `sku = "22_04-lts-gen2"`

Run `terraform plan` (don't apply) and look for `-/+` and the words **"forces replacement"**. You can't swap the OS under a running server, so Terraform must destroy it and build a new one, with a new IP address. Compare that with growing the disk (`volume_size = 12` on AWS), which is an in-place `~` change. Always read the plan!

Undo that change before moving on.

### Exercise 5: Terraform drift

In the cloud console, find the security group (AWS) or network security group (Azure) called `sre-lab-...` and **delete the HTTP rule**. The website stops working.

Run `terraform plan`. Terraform compares the real world with your code and offers to add the rule back. Run `terraform apply` to fix it.

### Exercise 6: Destroy and rebuild from scratch

This is the superpower of infrastructure as code.

```bash
cd terraform/aws            # or terraform/azure
terraform destroy           # type "yes"
terraform apply             # type "yes", brand new server
cd ../../ansible
ansible-playbook playbook.yml
```

Time yourself. A brand new, fully configured server in a few minutes, the same every time.

---

## Step 4: Clean Up (Don't Skip This)

```bash
cd 03-terraform-ansible/terraform/aws       # or terraform/azure
terraform destroy
```

Type `yes`. Check the summary says `Destroy complete!`. On Azure, you can double-check in the portal that the `sre-lab-rg` resource group is gone.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| `No valid credential sources found` (AWS) | AWS CLI not configured | Run `aws configure`, then `aws sts get-caller-identity` |
| `subscription ID could not be determined` (Azure) | `ARM_SUBSCRIPTION_ID` not set | `export ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)` |
| `no file exists at ~/.ssh/sre-lab.pub` | SSH key not created | Run the `ssh-keygen` command in Step 0 |
| `InvalidAMIID` or image not found | Image not available in your region | Try another region (`eu-west-2`, `us-east-1`) |
| Azure `SkuNotAvailable` for Standard_B1s | Size not offered in that region | Change `location` or try `vm_size = "Standard_B2ats_v2"` |
| Ansible `UNREACHABLE` / `Connection timed out` | Server still booting, or your IP changed | Wait a minute and retry. If your IP changed (new Wi-Fi), run `terraform apply` again to update the firewall |
| Ansible `Permission denied (publickey)` | Wrong user or key | AWS user is `ubuntu`, Azure is `azureuser`. Check `ansible/inventory.ini` |
| `couldn't resolve module/action 'community.docker.docker_compose_v2'` | Docker collection missing | `ansible-galaxy collection install community.docker` |
| Website doesn't load after the playbook succeeded | Using `https://` | Use `http://`. This lab has no TLS certificate |
| `Error acquiring the state lock` | A previous Terraform run crashed | Make sure nothing else is running, then `terraform force-unlock LOCK_ID` |

---

## Challenges (Go Further)

1. **Add a variable:** make the HTTP port a Terraform variable and use it in the firewall rule.
2. **Two servers:** use `count = 2` on the server resource, and update the inventory template to list both. Run the playbook once to configure both.
3. **Use a role:** move the Docker tasks into an Ansible role (`ansible-galaxy init roles/docker`) so other playbooks can reuse it.
4. **Remote state:** store Terraform state in an S3 bucket (AWS) or a Storage Account (Azure) instead of on your laptop. Why does a team need this?
5. **Deploy a real app:** change `app_image` and the compose template to run another container, such as the ShopSneakers login app from the [incident management lab](../02-incident-management/README.md).
6. **Pipeline:** run `terraform fmt -check`, `terraform validate` and `ansible-lint` in a GitHub Actions workflow on every pull request.

---

Part of [Site Reliability Engineering: A Beginner's Guide](../README.MD) by Godstime Chisom.
